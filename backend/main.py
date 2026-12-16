import os
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from . import auth
from .database import get_db, init_db, warn_if_ephemeral_database
from .routers import ai, tasks
from .routers import auth as auth_router
from .seed_demo import seed_demo_from_env

DEFAULT_ORIGINS = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://127.0.0.1:3000"


def parse_origins(raw: str | None) -> list[str]:
    """Split a comma-separated CORS_ORIGINS value; browsers send origins without a trailing slash."""
    value = raw or DEFAULT_ORIGINS
    origins = [o.strip().rstrip("/") for o in value.split(",") if o.strip()]
    if "*" in origins:
        # The middleware allows credentials, so a wildcard would let any site call the API as the user.
        raise RuntimeError("CORS_ORIGINS must list exact origins; '*' is not allowed.")
    return origins


@asynccontextmanager
async def lifespan(_: FastAPI):
    warn_if_ephemeral_database()
    init_db()
    seed_demo_from_env()
    yield


def create_app(load_env: bool = False) -> FastAPI:
    """Build the app. Only the real entry point (`app` below) loads .env; tests never do."""
    if load_env:
        from dotenv import load_dotenv

        load_dotenv(Path(__file__).resolve().parent.parent / ".env")

    auth.get_secret_key()  # fail fast with a clear error if SECRET_KEY is missing
    auth._algorithm()  # and if ALGORITHM is not an allowed HMAC algorithm

    application = FastAPI(title="Volunteer Task Manager API", lifespan=lifespan)
    application.add_middleware(
        CORSMiddleware,
        allow_origins=parse_origins(os.getenv("CORS_ORIGINS")),
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    application.include_router(auth_router.router)
    application.include_router(tasks.router)
    application.include_router(ai.router)

    @application.get("/")
    def read_root(db: Session = Depends(get_db)):
        # Also the host's health check (render.yaml), so a broken database must not report healthy.
        try:
            db.execute(text("SELECT 1"))
        except SQLAlchemyError:
            return JSONResponse(status_code=503, content={"detail": "Database unavailable"})
        return {"message": "Welcome to the Volunteer Task Manager API!"}

    return application


def __getattr__(name: str):
    # `uvicorn backend.main:app` resolves `app` here, so importing this module
    # (as the tests do) neither reads .env nor needs SECRET_KEY.
    if name == "app":
        application = create_app(load_env=True)
        globals()["app"] = application
        return application
    raise AttributeError(name)
