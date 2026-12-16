import os
import tempfile
import uuid

# Set the environment BEFORE importing the app. Tests never read a developer's .env:
# only the real entry point (backend.main.app) loads it.
os.environ["SECRET_KEY"] = "test-secret-key-for-pytest-only-0123456789"
os.environ["DATABASE_URL"] = f"sqlite:///{tempfile.mkdtemp()}/test.db"
os.environ.pop("OPENAI_API_KEY", None)

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from backend import rate_limit
from backend.database import Base, get_db, normalize_database_url
from backend.main import create_app


@pytest.fixture(autouse=True)
def _fresh_rate_limits(monkeypatch):
    """Every test starts with empty per-IP counters and the proxy/limit env at its defaults."""
    for name in ("AUTH_RATE_LIMIT", "AUTH_RATE_WINDOW_SECONDS", "TRUST_PROXY_HEADERS", "TRUSTED_PROXY_HOPS", "AI_DAILY_LIMIT",
                 "AI_GLOBAL_DAILY_LIMIT", "REGISTER_DAILY_LIMIT", "ALGORITHM", "CORS_ORIGINS"):
        monkeypatch.delenv(name, raising=False)
    rate_limit.reset()
    yield
    rate_limit.reset()


class FakeClock:
    """Stands in for rate_limit.clock (seconds) and ai_quota.utc_now (datetime)."""

    def __init__(self):
        from datetime import datetime, timezone

        self.seconds = 1000.0
        self.start = datetime(2026, 1, 1, 12, 0, tzinfo=timezone.utc)

    def advance(self, seconds: float) -> None:
        self.seconds += seconds

    def monotonic(self) -> float:
        return self.seconds

    def now(self):
        from datetime import timedelta

        return self.start + timedelta(seconds=self.seconds - 1000.0)


@pytest.fixture()
def fake_clock(monkeypatch):
    from backend import ai_quota

    clock = FakeClock()
    monkeypatch.setattr(rate_limit, "clock", clock.monotonic)
    monkeypatch.setattr(ai_quota, "utc_now", clock.now)
    return clock


# Unset: every test gets a fresh in-memory SQLite database and no services are needed.
# Set to a Postgres server URL whose user may CREATE/DROP DATABASE: the suite runs against one
# throwaway database on that server, with every table created before and dropped after each test.
TEST_DATABASE_URL = os.getenv("TEST_DATABASE_URL")
ON_POSTGRES = bool(TEST_DATABASE_URL)


def pytest_configure(config):
    config.addinivalue_line(
        "markers",
        "sqlite_only(reason): needs SQLite-specific SQL; skipped when TEST_DATABASE_URL points at Postgres",
    )


def pytest_collection_modifyitems(config, items):
    if not ON_POSTGRES:
        return
    for item in items:
        marker = item.get_closest_marker("sqlite_only")
        if marker:
            item.add_marker(pytest.mark.skip(reason=f"SQLite only: {marker.kwargs.get('reason', '')}"))


@pytest.fixture(scope="session")
def _postgres_test_db():
    """One uniquely named database on the TEST_DATABASE_URL server for the whole run."""
    admin = create_engine(normalize_database_url(TEST_DATABASE_URL), isolation_level="AUTOCOMMIT")
    name = f"vt_suite_{uuid.uuid4().hex[:12]}"
    with admin.connect() as c:
        c.execute(text(f'CREATE DATABASE "{name}"'))
    try:
        yield make_url(normalize_database_url(TEST_DATABASE_URL)).set(database=name).render_as_string(hide_password=False)
    finally:
        with admin.connect() as c:
            c.execute(text(f'DROP DATABASE IF EXISTS "{name}" WITH (FORCE)'))
        admin.dispose()


@pytest.fixture()
def test_engine(request):
    """Engine for the client fixture: in-memory SQLite by default, Postgres when TEST_DATABASE_URL is set."""
    if ON_POSTGRES:
        engine = create_engine(request.getfixturevalue("_postgres_test_db"))
    else:
        engine = create_engine(
            "sqlite://",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
    yield engine
    engine.dispose()


@pytest.fixture()
def client(test_engine):
    """TestClient backed by a fresh, empty database per test."""
    engine = test_engine
    from backend import models  # noqa: F401

    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    TestingSession = sessionmaker(autocommit=False, autoflush=False, bind=engine)

    def override_get_db():
        db = TestingSession()
        try:
            yield db
        finally:
            db.close()

    app = create_app()
    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    engine.dispose()
    Base.metadata.drop_all(bind=engine)


def register_and_login(client: TestClient, email: str, password: str = "pw123456") -> dict:
    r = client.post("/auth/register", json={"email": email, "password": password})
    assert r.status_code == 201, r.text
    r = client.post("/auth/login", data={"username": email, "password": password})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


@pytest.fixture()
def auth_headers(client):
    return register_and_login(client, "alice@example.com")


@pytest.fixture()
def other_headers(client):
    return register_and_login(client, "bob@example.com")
