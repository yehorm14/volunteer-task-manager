import asyncio
import logging
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.concurrency import run_in_threadpool
from openai import APIConnectionError, AsyncOpenAI, OpenAI, OpenAIError, RateLimitError
from pydantic import ValidationError
from sqlalchemy.orm import Session

from .. import ai_quota, models, schemas
from ..ai_client import (
    AI_MODEL,
    CATEGORIZE_MAX_TOKENS,
    EXTRACT_MAX_TOKENS,
    get_async_openai_client,
    get_openai_client,
)
from ..deps import DB, OwnedTask, WritableUser

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/tasks", tags=["ai"])

AI_UNAVAILABLE_DETAIL = "AI service is currently unavailable. Please try again later."
AI_INVALID_TASK_DETAIL = "The AI returned a task that could not be used. Please try again or rephrase your notes."


@router.post("/{task_id}/ai-categorize")
def categorize_task_with_ai(
    user: WritableUser,  # the public sample workspace may not spend AI credits
    task: OwnedTask,  # resolved first: 404 for a missing/foreign task beats 503 for a missing key
    client: Annotated[OpenAI, Depends(get_openai_client)],
    db: DB,
):
    # Charged here, after every dependency and the request itself were validated (404/503/422 cost
    # nothing); 429 once the quota is used up. Any failure after this point refunds the call.
    charge = (user.id, ai_quota.consume(db, user.id))
    try:
        response = client.chat.completions.create(
            model=AI_MODEL,
            messages=[
                {
                    "role": "system",
                    "content": "You are a professional organizer. Categorize this task into one word and give a 10-word explanation.",
                },
                {"role": "user", "content": f"Title: {task.title}\nDescription: {task.description}"},
            ],
            max_tokens=CATEGORIZE_MAX_TOKENS,
            timeout=10.0,
        )
        return {"task_id": task.id, "ai_suggestion": response.choices[0].message.content}
    except OpenAIError:
        logger.exception("OpenAI categorize request failed")
        ai_quota.refund(db, *charge)
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=AI_UNAVAILABLE_DETAIL)
    except Exception:
        ai_quota.refund(db, *charge)
        raise


def _create_extracted_task(db: Session, owner_id: int, task: schemas.TaskCreate) -> models.Task:
    """Blocking DB work for /tasks/extract; call it through run_in_threadpool from the async route."""
    new_task = models.Task(**task.model_dump(), owner_id=owner_id)
    db.add(new_task)
    db.commit()
    db.refresh(new_task)
    return new_task


@router.post("/extract", response_model=schemas.Task, status_code=status.HTTP_201_CREATED)
async def extract_task_from_notes(
    payload: schemas.ExtractRequest,
    current_user: WritableUser,
    db: DB,
    aclient: Annotated[AsyncOpenAI, Depends(get_async_openai_client)],
) -> models.Task:
    """Extract a structured task from free-text notes using structured output."""
    # Read the id before leaving the dependency phase; current_user.id could lazy-load later.
    user_id: int = current_user.id  # type: ignore[assignment]
    # Charged only after the body and dependencies validated (422/503 cost nothing).
    day = await run_in_threadpool(ai_quota.consume, db, user_id)
    charge = (user_id, day)
    try:
        return await _extract(payload, db, aclient, user_id)
    except Exception:
        # Refusals, empty or invalid output, provider errors and anything unexpected give the call back.
        await run_in_threadpool(ai_quota.refund, db, *charge)
        raise


async def _extract(payload: schemas.ExtractRequest, db: Session, aclient: AsyncOpenAI, user_id: int) -> models.Task:
    max_attempts = 2

    for attempt in range(max_attempts):
        try:
            response = await aclient.beta.chat.completions.parse(
                model=AI_MODEL,
                messages=[
                    {
                        "role": "system",
                        "content": "You are a professional secretary. Extract a volunteer task from the notes. Keep the title concise.",
                    },
                    {"role": "user", "content": payload.notes},
                ],
                response_format=schemas.ParsedTask,
                max_tokens=EXTRACT_MAX_TOKENS,
                timeout=15.0,
            )

            ai_message = response.choices[0].message

            if getattr(ai_message, "refusal", None):
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"AI Refusal: {ai_message.refusal}",
                )

            extracted = ai_message.parsed
            if not extracted:
                raise HTTPException(status_code=500, detail="AI failed to parse content.")

            task = schemas.TaskCreate(title=extracted.title, description=extracted.description)
            return await run_in_threadpool(_create_extracted_task, db, user_id, task)

        except ValidationError:
            logger.warning("AI extract returned a task that failed validation")
            raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=AI_INVALID_TASK_DETAIL)

        except (RateLimitError, APIConnectionError):
            if attempt == max_attempts - 1:
                logger.exception("OpenAI extract request failed after retries")
                raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=AI_UNAVAILABLE_DETAIL)
            await asyncio.sleep(1.5 * (attempt + 1))

        except OpenAIError:
            logger.exception("OpenAI extract request failed")
            raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=AI_UNAVAILABLE_DETAIL)

    raise HTTPException(status_code=500, detail="Extraction failed unexpectedly.")
