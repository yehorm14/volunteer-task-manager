import logging

from sqlalchemy.exc import OperationalError

from backend.database import get_db, warn_if_ephemeral_database


def test_health_check_reports_ok_when_database_answers(client):
    r = client.get("/")
    assert r.status_code == 200
    assert "Welcome" in r.json()["message"]


def test_health_check_returns_503_when_database_is_unreachable(client):
    class BrokenSession:
        def execute(self, *_args, **_kwargs):
            raise OperationalError("SELECT 1", {}, Exception("connection refused"))

        def close(self):
            pass

    def broken_db():
        yield BrokenSession()

    client.app.dependency_overrides[get_db] = broken_db
    r = client.get("/")
    assert r.status_code == 503
    assert r.json() == {"detail": "Database unavailable"}


def _clear_host_env(monkeypatch):
    for name in ("DATABASE_URL", "RENDER", "DYNO", "FLY_APP_NAME", "RAILWAY_ENVIRONMENT"):
        monkeypatch.delenv(name, raising=False)


def test_warns_when_hosted_without_database_url(monkeypatch, caplog):
    _clear_host_env(monkeypatch)
    monkeypatch.setenv("RENDER", "true")
    with caplog.at_level(logging.WARNING, logger="backend.database"):
        assert warn_if_ephemeral_database() is True
    assert "DATABASE_URL is not set" in caplog.text
    assert "lost on redeploy" in caplog.text


def test_no_warning_when_database_url_is_set(monkeypatch, caplog):
    _clear_host_env(monkeypatch)
    monkeypatch.setenv("RENDER", "true")
    monkeypatch.setenv("DATABASE_URL", "postgresql://user:pw@db/app")
    with caplog.at_level(logging.WARNING, logger="backend.database"):
        assert warn_if_ephemeral_database() is False
    assert caplog.text == ""


def test_no_warning_for_local_development(monkeypatch, caplog):
    _clear_host_env(monkeypatch)
    with caplog.at_level(logging.WARNING, logger="backend.database"):
        assert warn_if_ephemeral_database() is False
    assert caplog.text == ""
