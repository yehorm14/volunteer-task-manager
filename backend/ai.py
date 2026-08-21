# ai.py
"""AI integration, isolated from main.py so:

1. The OpenAI client is constructed lazily, on first real use, instead of at
   import time. Previously `OpenAI()` / `AsyncOpenAI()` ran as soon as
   main.py was imported, which raised immediately if OPENAI_API_KEY was
   unset -- taking the *entire* API down with it, not just the AI routes.
2. There's a deterministic "demo" mode that needs no network call and no
   API key, so a public demo deployment can showcase the AI features
   without live OpenAI spend, and so tests never make real network calls.
3. Routes and tests depend on this module's functions rather than
   constructing clients themselves, so they're trivial to monkeypatch.
"""
from functools import lru_cache

from fastapi import HTTPException, status
from openai import AsyncOpenAI, OpenAI, OpenAIError

from .config import settings
from .schemas import ParsedTask


@lru_cache
def get_sync_client() -> OpenAI:
    return OpenAI(api_key=settings.OPENAI_API_KEY)


@lru_cache
def get_async_client() -> AsyncOpenAI:
    return AsyncOpenAI(api_key=settings.OPENAI_API_KEY)


def _require_ai_enabled() -> None:
    if settings.resolved_ai_mode == "off":
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "AI features are currently disabled on this deployment "
                "(no OPENAI_API_KEY configured and AI_MODE is not 'demo')."
            ),
        )


def categorize_task(title: str, description: str | None) -> str:
    """Return a one-word category plus a short explanation for a task."""
    _require_ai_enabled()

    if settings.resolved_ai_mode == "demo":
        return _demo_categorize(title, description)

    try:
        response = get_sync_client().chat.completions.create(
            model="gpt-4o-mini",
            messages=[
                {
                    "role": "system",
                    "content": "You are a professional organizer. Categorize this task into one word and give a 10-word explanation.",
                },
                {"role": "user", "content": f"Title: {title}\nDescription: {description}"},
            ],
            timeout=10.0,
        )
        return response.choices[0].message.content or ""
    except OpenAIError as e:
        raise HTTPException(status_code=500, detail=f"AI Service Error: {str(e)}")


async def extract_task(notes: str) -> ParsedTask:
    """Extract a structured task (title + description) from freeform notes."""
    _require_ai_enabled()

    if settings.resolved_ai_mode == "demo":
        return _demo_extract(notes)

    response = await get_async_client().beta.chat.completions.parse(
        model="gpt-4o-mini",
        messages=[
            {
                "role": "system",
                "content": "You are a professional secretary. Extract a volunteer task from the notes. Keep the title concise.",
            },
            {"role": "user", "content": notes},
        ],
        response_format=ParsedTask,
        timeout=15.0,
    )

    ai_message = response.choices[0].message

    if getattr(ai_message, "refusal", None):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"AI Refusal: {ai_message.refusal}",
        )

    parsed = ai_message.parsed
    if not parsed:
        raise HTTPException(status_code=500, detail="AI failed to parse content.")

    return parsed


# ── Demo mode: deterministic, offline, free ─────────────────────────

_DEMO_CATEGORIES = [
    "Outreach", "Logistics", "Fundraising", "Admin", "Coordination", "Communication",
]


def _demo_categorize(title: str, description: str | None) -> str:
    text = f"{title} {description or ''}"
    category = _DEMO_CATEGORIES[abs(hash(text)) % len(_DEMO_CATEGORIES)]
    return f"{category} — demo mode, no live AI call was made for this task."


def _demo_extract(notes: str) -> ParsedTask:
    cleaned = " ".join(notes.split())
    title = cleaned[:60] + ("…" if len(cleaned) > 60 else "")
    return ParsedTask(
        title=title or "Untitled task",
        description=f"(Demo mode) Extracted from notes: {cleaned}",
    )
