"""Create a demo user with a sample workspace of tasks. Safe to run repeatedly.

    DEMO_USER_EMAIL=demo@example.com DEMO_USER_PASSWORD=demo-password python -m backend.seed_demo

The API also calls seed_demo_from_env() at startup, so setting both variables is enough.
With DEMO_PUBLIC=1 the password may be left out (see backend/demo.py).
"""
import os
import secrets
import sys

from sqlalchemy.orm import Session

from . import auth, demo, models, schemas
from .database import _session_factory, init_db

SAMPLE_TASKS = [
    ("Call the food bank about Saturday's collection", "Confirm volunteer numbers and the drop-off time.", "pending"),
    ("Print sign-in sheets for the community garden", "Twenty copies, one per table.", "in_progress"),
    ("Send thank-you emails to last month's volunteers", None, "completed"),
    (
        "Book the church hall for the winter coat drive",
        "Ask for the first two Saturdays in January, 9am to 1pm, and check there are enough tables.",
        "pending",
    ),
    (
        "Find two drivers for the Tuesday meals-on-wheels round",
        "Both need a clean licence and their own car. Routes cover the east side, about two hours each.",
        "pending",
    ),
    (
        "Update the volunteer rota for the December shifts",
        "Swap Priya to mornings and cover the gaps left by the school holidays.",
        "in_progress",
    ),
    (
        "Order hi-vis vests for the park clean-up team",
        "Fifteen vests in mixed sizes. Get quotes from two suppliers before ordering.",
        "in_progress",
    ),
    (
        "Collect DBS check forms from new youth club helpers",
        "All four forms are in and filed with the coordinator.",
        "completed",
    ),
]


def _add_missing_sample_tasks(db: Session, user: models.User) -> bool:
    """Give the demo user any sample task it does not have yet, matched by title."""
    existing = {title for (title,) in db.query(models.Task.title).filter(models.Task.owner_id == user.id)}
    added = False
    for title, description, status in SAMPLE_TASKS:
        if title not in existing:
            db.add(models.Task(title=title, description=description, status=status, owner_id=user.id))
            added = True
    return added


def seed_demo(db: Session, email: str, password: str) -> bool:
    """Create the demo user and its sample tasks. Returns True if anything was created.

    Running it again creates nothing, except that a demo user seeded from an older, shorter
    sample list gets the newer sample tasks. A non-demo account with this email is never touched.
    """
    if len(password) < schemas.MIN_PASSWORD_LENGTH:
        raise ValueError(f"Demo password must be at least {schemas.MIN_PASSWORD_LENGTH} characters.")
    email = schemas.normalize_email(email)
    user = db.query(models.User).filter(models.User.email == email).first()
    if user is not None:
        if not user.is_demo or not _add_missing_sample_tasks(db, user):
            return False
        db.commit()
        return True
    user = models.User(email=email, hashed_password=auth.get_password_hash(password), is_demo=True)
    db.add(user)
    db.flush()
    _add_missing_sample_tasks(db, user)
    db.commit()
    return True


def seed_demo_from_env() -> bool:
    """Seed from DEMO_USER_EMAIL and DEMO_USER_PASSWORD. Does nothing unless both are set."""
    email = os.getenv("DEMO_USER_EMAIL", "").strip()
    password = os.getenv("DEMO_USER_PASSWORD", "")
    if email and not password and demo.is_public_demo_enabled():
        # Public sample workspace: visitors use POST /auth/demo, so nobody ever needs this password.
        password = secrets.token_urlsafe(24)
    if not email or not password:
        return False
    init_db()
    db = _session_factory()()
    try:
        return seed_demo(db, email, password)
    finally:
        db.close()


if __name__ == "__main__":
    from pathlib import Path

    from dotenv import load_dotenv

    load_dotenv(Path(__file__).resolve().parent.parent / ".env")
    if not (os.getenv("DEMO_USER_EMAIL") and os.getenv("DEMO_USER_PASSWORD")):
        sys.exit("Set DEMO_USER_EMAIL and DEMO_USER_PASSWORD first.")
    print("Demo user created." if seed_demo_from_env() else "Demo user already exists.")
