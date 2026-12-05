"""In-memory sliding-window rate limiter (per process, lost on restart)."""

import threading
import time
from collections import deque
from collections.abc import Callable, Hashable

WINDOW_SECONDS = 60.0


class SlidingWindowRateLimiter:
    def __init__(self, clock: Callable[[], float] = time.monotonic):
        self._clock = clock
        self._hits: dict[Hashable, deque[float]] = {}
        self._lock = threading.Lock()
        self._last_cleanup = clock()

    # Records a hit and returns True if `key` made fewer than `limit` hits in the
    # last minute; otherwise returns False and records nothing.
    def allow(self, key: Hashable, limit: int) -> bool:
        if limit <= 0:
            return False
        now = self._clock()
        with self._lock:
            hits = self._hits.setdefault(key, deque())
            while hits and now - hits[0] >= WINDOW_SECONDS:
                hits.popleft()
            if len(hits) >= limit:
                return False
            hits.append(now)
            self._forget_idle(now)
            return True

    # Drops keys without recent hits so the dict does not grow forever;
    # runs at most once a minute
    def _forget_idle(self, now: float) -> None:
        if now - self._last_cleanup < WINDOW_SECONDS:
            return
        self._last_cleanup = now
        idle = [
            key
            for key, hits in self._hits.items()
            if not hits or now - hits[-1] >= WINDOW_SECONDS
        ]
        for key in idle:
            del self._hits[key]

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()
