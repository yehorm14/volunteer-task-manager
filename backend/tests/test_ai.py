import asyncio
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import httpx
import openai
import pytest

from backend import schemas
from backend.ai_client import AI_DISABLED_DETAIL, get_async_openai_client, get_openai_client


@pytest.fixture()
def task_id(client, auth_headers):
    r = client.post("/tasks", json={"title": "Call the shelter"}, headers=auth_headers)
    return r.json()["id"]


def test_app_starts_without_openai_key(client):
    # The fixture removes OPENAI_API_KEY before import; reaching here means startup worked.
    assert client.get("/").status_code == 200


def test_categorize_returns_503_without_key(client, auth_headers, task_id):
    r = client.post(f"/tasks/{task_id}/ai-categorize", headers=auth_headers)
    assert r.status_code == 503
    assert r.json()["detail"] == AI_DISABLED_DETAIL


def test_extract_returns_503_without_key(client, auth_headers):
    r = client.post("/tasks/extract", json={"notes": "call shelter"}, headers=auth_headers)
    assert r.status_code == 503
    assert r.json()["detail"] == AI_DISABLED_DETAIL


def test_categorize_with_mocked_client(client, auth_headers, task_id):
    fake = MagicMock()
    fake.chat.completions.create.return_value = SimpleNamespace(
        choices=[SimpleNamespace(message=SimpleNamespace(content="Outreach: contacting a partner organisation."))]
    )
    client.app.dependency_overrides[get_openai_client] = lambda: fake

    r = client.post(f"/tasks/{task_id}/ai-categorize", headers=auth_headers)

    assert r.status_code == 200
    assert r.json() == {"task_id": task_id, "ai_suggestion": "Outreach: contacting a partner organisation."}
    assert fake.chat.completions.create.call_args.kwargs["model"] == "gpt-4o-mini"


def test_categorize_other_users_task_is_404(client, other_headers, task_id):
    client.app.dependency_overrides[get_openai_client] = lambda: MagicMock()
    r = client.post(f"/tasks/{task_id}/ai-categorize", headers=other_headers)
    assert r.status_code == 404


def test_extract_with_mocked_client_creates_task(client, auth_headers):
    parsed = schemas.ParsedTask(title="Call shelter", description="Ask about food donations next Tuesday.")
    fake = MagicMock()
    fake.beta.chat.completions.parse = AsyncMock(
        return_value=SimpleNamespace(
            choices=[SimpleNamespace(message=SimpleNamespace(refusal=None, parsed=parsed))]
        )
    )
    client.app.dependency_overrides[get_async_openai_client] = lambda: fake

    r = client.post("/tasks/extract", json={"notes": "call shelter re food, tues"}, headers=auth_headers)

    assert r.status_code == 201
    body = r.json()
    assert body["title"] == "Call shelter"
    assert body["status"] == "pending"
    # The task was persisted for the caller.
    tasks = client.get("/tasks", headers=auth_headers).json()
    assert [t["title"] for t in tasks] == ["Call shelter"]


def test_extract_refusal_returns_400(client, auth_headers):
    fake = MagicMock()
    fake.beta.chat.completions.parse = AsyncMock(
        return_value=SimpleNamespace(
            choices=[SimpleNamespace(message=SimpleNamespace(refusal="no", parsed=None))]
        )
    )
    client.app.dependency_overrides[get_async_openai_client] = lambda: fake

    r = client.post("/tasks/extract", json={"notes": "x"}, headers=auth_headers)
    assert r.status_code == 400


def _extract_returning(client, title, description="d"):
    parsed = SimpleNamespace(title=title, description=description)  # bypasses ParsedTask, like a loose provider
    fake = MagicMock()
    fake.beta.chat.completions.parse = AsyncMock(
        return_value=SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(refusal=None, parsed=parsed))])
    )
    client.app.dependency_overrides[get_async_openai_client] = lambda: fake


def test_extract_strips_generated_title(client, auth_headers):
    _extract_returning(client, "  Call shelter  ")
    r = client.post("/tasks/extract", json={"notes": "x"}, headers=auth_headers)
    assert r.status_code == 201
    assert r.json()["title"] == "Call shelter"


@pytest.mark.parametrize(
    "title, description",
    [
        ("", "d"),
        ("   \n\t", "d"),
        ("x" * (schemas.MAX_TITLE_LENGTH + 1), "d"),
        ("Call shelter", "x" * (schemas.MAX_DESCRIPTION_LENGTH + 1)),
    ],
)
def test_extract_invalid_output_creates_nothing_and_refunds_quota(client, auth_headers, monkeypatch, title, description):
    monkeypatch.setenv("AI_DAILY_LIMIT", "1")
    calls: list = []
    _spy_off_loop(monkeypatch, "backend.ai_quota.refund", calls)
    _extract_returning(client, title, description)
    r = client.post("/tasks/extract", json={"notes": "x"}, headers=auth_headers)
    assert r.status_code == 502
    assert "could not be used" in r.json()["detail"]
    assert client.get("/tasks", headers=auth_headers).json() == []
    assert calls == ["off_loop"]

    _extract_returning(client, "Call shelter")
    retry = client.post("/tasks/extract", json={"notes": "x"}, headers=auth_headers)
    assert retry.status_code == 201


# --- ordering: ownership is checked before AI availability -------------------

def test_categorize_missing_task_is_404_even_without_key(client, auth_headers):
    assert client.post("/tasks/999/ai-categorize", headers=auth_headers).status_code == 404


def test_categorize_foreign_task_is_404_even_without_key(client, other_headers, task_id):
    assert client.post(f"/tasks/{task_id}/ai-categorize", headers=other_headers).status_code == 404


# --- provider errors map to a generic 503 ------------------------------------

SECRET_TEXT = "provider-internal-detail-xyz"


def _connection_error():
    return openai.APIConnectionError(request=httpx.Request("POST", "http://openai.invalid"))


@pytest.mark.parametrize("exc", [_connection_error(), openai.OpenAIError(SECRET_TEXT)])
def test_categorize_provider_errors_are_503_and_generic(client, auth_headers, task_id, exc):
    fake = MagicMock()
    fake.chat.completions.create.side_effect = exc
    client.app.dependency_overrides[get_openai_client] = lambda: fake

    r = client.post(f"/tasks/{task_id}/ai-categorize", headers=auth_headers)

    assert r.status_code == 503
    assert SECRET_TEXT not in r.text


@pytest.mark.parametrize("exc", [_connection_error(), openai.OpenAIError(SECRET_TEXT)])
def test_extract_provider_errors_are_503_and_generic(client, auth_headers, monkeypatch, exc):
    monkeypatch.setattr("backend.routers.ai.asyncio.sleep", AsyncMock())
    fake = MagicMock()
    fake.beta.chat.completions.parse = AsyncMock(side_effect=exc)
    client.app.dependency_overrides[get_async_openai_client] = lambda: fake

    r = client.post("/tasks/extract", json={"notes": "x"}, headers=auth_headers)

    assert r.status_code == 503
    assert SECRET_TEXT not in r.text


def test_extract_requires_json_body_not_query_param(client, auth_headers):
    client.app.dependency_overrides[get_async_openai_client] = lambda: MagicMock()
    r = client.post("/tasks/extract", params={"notes": "private notes"}, headers=auth_headers)
    assert r.status_code == 422


def test_extract_rejects_empty_notes(client, auth_headers):
    client.app.dependency_overrides[get_async_openai_client] = lambda: MagicMock()
    r = client.post("/tasks/extract", json={"notes": ""}, headers=auth_headers)
    assert r.status_code == 422


# --- the async route must not run blocking DB work on the event loop ----------

def _spy_off_loop(monkeypatch, target: str, calls: list):
    """Wrap `target` so each call records whether it ran on the event-loop thread."""
    module_path, name = target.rsplit(".", 1)
    module = __import__(module_path, fromlist=[name])
    original = getattr(module, name)

    def wrapper(*args, **kwargs):
        try:
            asyncio.get_running_loop()
            calls.append("on_loop")
        except RuntimeError:
            calls.append("off_loop")
        return original(*args, **kwargs)

    monkeypatch.setattr(module, name, wrapper)


def test_extract_persists_task_off_the_event_loop(client, auth_headers, monkeypatch):
    calls: list = []
    _spy_off_loop(monkeypatch, "backend.routers.ai._create_extracted_task", calls)
    parsed = schemas.ParsedTask(title="Call shelter", description="d")
    fake = MagicMock()
    fake.beta.chat.completions.parse = AsyncMock(
        return_value=SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(refusal=None, parsed=parsed))])
    )
    client.app.dependency_overrides[get_async_openai_client] = lambda: fake

    r = client.post("/tasks/extract", json={"notes": "x"}, headers=auth_headers)

    assert r.status_code == 201
    assert calls == ["off_loop"]


def test_extract_refund_runs_off_the_event_loop(client, auth_headers, monkeypatch):
    calls: list = []
    _spy_off_loop(monkeypatch, "backend.ai_quota.refund", calls)
    fake = MagicMock()
    fake.beta.chat.completions.parse = AsyncMock(side_effect=openai.OpenAIError("boom"))
    client.app.dependency_overrides[get_async_openai_client] = lambda: fake

    r = client.post("/tasks/extract", json={"notes": "x"}, headers=auth_headers)

    assert r.status_code == 503
    assert calls == ["off_loop"]


def test_clients_use_few_retries_and_calls_cap_tokens(client, auth_headers, task_id, monkeypatch):
    """Issue #75."""
    from backend import ai_client

    monkeypatch.setenv("OPENAI_API_KEY", "sk-test")
    ai_client._sync_client.cache_clear()
    ai_client._async_client.cache_clear()
    try:
        assert ai_client.get_openai_client().max_retries == ai_client.AI_MAX_RETRIES == 1
        assert ai_client.get_async_openai_client().max_retries == 1
    finally:
        ai_client._sync_client.cache_clear()
        ai_client._async_client.cache_clear()

    fake = MagicMock()
    fake.chat.completions.create.return_value = SimpleNamespace(
        choices=[SimpleNamespace(message=SimpleNamespace(content="x"))]
    )
    client.app.dependency_overrides[get_openai_client] = lambda: fake
    client.post(f"/tasks/{task_id}/ai-categorize", headers=auth_headers)
    kwargs = fake.chat.completions.create.call_args.kwargs
    assert kwargs["max_tokens"] == ai_client.CATEGORIZE_MAX_TOKENS
    assert kwargs["model"] == ai_client.AI_MODEL
