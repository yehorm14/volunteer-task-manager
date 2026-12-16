"""Per-IP rate limit for the credential endpoints (/auth/login, /auth/register).

An in-process sliding window: it needs no extra service, but each API process counts on its own,
so with N workers the effective limit is N times higher. It resets when the process restarts.
Time comes from `clock`, which tests replace (or call `reset()`), so no test has to sleep.
"""
import math
import os
import threading
import time
from collections import OrderedDict, deque

from fastapi import HTTPException, Request, status

DEFAULT_AUTH_RATE_LIMIT = 5
DEFAULT_AUTH_RATE_WINDOW_SECONDS = 60
# New accounts per IP per day, on top of the per-minute limit, so one client cannot
# create many accounts (each with its own AI quota) in a day.
DEFAULT_REGISTER_DAILY_LIMIT = 20
DAY_SECONDS = 24 * 60 * 60

# Replaced in tests with a fake clock; must return seconds as a float.
clock = time.monotonic

# Hard cap on tracked (route, IP) keys, so a flood of distinct addresses cannot grow memory without bound.
MAX_TRACKED_KEYS = 10_000

_lock = threading.Lock()
# Ordered least- to most-recently seen; the oldest keys are evicted once MAX_TRACKED_KEYS is exceeded.
_hits: "OrderedDict[tuple[str, str], deque[float]]" = OrderedDict()
_last_prune = 0.0
# Window length (seconds) of each bucket seen so far, for pruning.
_windows: dict[str, int] = {}


def _env_positive_int(name: str, default: int) -> int:
    raw = os.getenv(name)
    if raw is None or not raw.strip():
        return default
    try:
        value = int(raw)
    except ValueError:
        value = 0
    if value < 1:
        raise RuntimeError(f"{name} must be a positive integer, got {raw!r}.")
    return value


def reset() -> None:
    """Forget all counters (used by the test suite between tests)."""
    global _last_prune
    with _lock:
        _hits.clear()
        _windows.clear()
        _last_prune = 0.0


def client_ip(request: Request) -> str:
    """The caller's IP. X-Forwarded-For is only read when TRUST_PROXY_HEADERS=1.

    Each proxy appends the address it saw to the right of the header, so entries further left can
    be forged by the client. We take the entry TRUSTED_PROXY_HOPS places from the right
    (default 1: the address the first proxy in front of the API saw).
    """
    peer = request.client.host if request.client else "unknown"
    if os.getenv("TRUST_PROXY_HEADERS", "").strip().lower() not in {"1", "true", "yes", "on"}:
        return peer
    forwarded = [p.strip() for p in request.headers.get("x-forwarded-for", "").split(",") if p.strip()]
    hops = _env_positive_int("TRUSTED_PROXY_HOPS", 1)
    if len(forwarded) >= hops:
        return forwarded[-hops]
    return peer


def limit_auth_attempts(request: Request) -> None:
    """Dependency: 429 once one IP exceeds the allowed attempts per window on this route."""
    limit = _env_positive_int("AUTH_RATE_LIMIT", DEFAULT_AUTH_RATE_LIMIT)
    window = _env_positive_int("AUTH_RATE_WINDOW_SECONDS", DEFAULT_AUTH_RATE_WINDOW_SECONDS)
    _check(request.url.path, client_ip(request), limit, window)


def limit_registrations_per_day(request: Request) -> None:
    """Dependency: 429 once one IP has registered REGISTER_DAILY_LIMIT accounts in 24 hours."""
    limit = _env_positive_int("REGISTER_DAILY_LIMIT", DEFAULT_REGISTER_DAILY_LIMIT)
    _check("register-per-day", client_ip(request), limit, DAY_SECONDS)


def _check(bucket: str, ip: str, limit: int, window: int) -> None:
    global _last_prune
    key = (bucket, ip)
    now = clock()
    with _lock:
        _windows[bucket] = window
        if now - _last_prune >= window or now < _last_prune:  # at most once per window, not per request
            _last_prune = now
            # Each key expires after its own bucket's window, so the daily bucket is not pruned early.
            for k in [k for k, v in _hits.items() if not v or v[-1] <= now - _windows.get(k[0], window)]:
                del _hits[k]
        hits = _hits.get(key)
        if hits is None:
            hits = _hits[key] = deque()
        else:
            _hits.move_to_end(key)
        while hits and hits[0] <= now - window:
            hits.popleft()
        if len(hits) >= limit:
            retry_after = max(1, math.ceil(hits[0] + window - now))
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=f"Too many attempts. Please wait {retry_after} seconds and try again.",
                headers={"Retry-After": str(retry_after)},
            )
        hits.append(now)
        while len(_hits) > MAX_TRACKED_KEYS:
            _hits.popitem(last=False)
