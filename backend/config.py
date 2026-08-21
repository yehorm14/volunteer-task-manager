# config.py
"""Central application settings, loaded once from the environment / .env file.

Replaces the ad-hoc os.getenv() calls that used to be scattered across
auth.py and main.py, and removes the hardcoded SECRET_KEY fallback that
previously shipped in the repo.
"""
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # Auth
    SECRET_KEY: str
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30

    # Database
    DATABASE_URL: str = "sqlite:///./volunteer.db"

    # AI
    OPENAI_API_KEY: str | None = None
    # "live"  -> call OpenAI for real (requires OPENAI_API_KEY)
    # "demo"  -> deterministic canned responses, no network call, no cost
    # "off"   -> AI routes return 503, rest of the app still works
    AI_MODE: Literal["live", "demo", "off"] = "off"

    # CORS - comma-separated list of allowed origins
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://127.0.0.1:3000"

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    @property
    def resolved_ai_mode(self) -> Literal["live", "demo", "off"]:
        """AI_MODE=live is only honoured if a key is actually present."""
        if self.AI_MODE == "live" and not self.OPENAI_API_KEY:
            return "off"
        return self.AI_MODE


settings = Settings()  # type: ignore[call-arg]  # SECRET_KEY is supplied via env/.env
