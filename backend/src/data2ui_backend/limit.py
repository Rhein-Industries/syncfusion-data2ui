"""Schützt das Backend. Die Grenzen in der Web-UI schützen nur den Browser."""

from __future__ import annotations

import time
from collections import deque


class PerMinute:
    """Höchstens `limit` Aufrufe je Person in jeder Zeitspanne von einer Minute."""

    def __init__(self, limit: int) -> None:
        self._limit = limit
        self._times: dict[str, deque[float]] = {}

    def take(self, person: str, now: float | None = None) -> bool:
        now = time.monotonic() if now is None else now
        # Wer eine Minute lang nichts gesendet hat, hinterlässt keinen Eintrag.
        for name in [name for name, times in self._times.items() if now - times[-1] >= 60]:
            del self._times[name]
        times = self._times.get(person, deque())
        while times and now - times[0] >= 60:
            times.popleft()
        if len(times) >= self._limit:
            return False
        times.append(now)
        self._times[person] = times
        return True
