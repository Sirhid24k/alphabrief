"""In-process cache with a time to live, for async loaders.

Chain reads are slow and the data moves once per block at most, so each
answer is kept for a few minutes. Callers that ask for the same key while a
load is running wait for that one load. A failed load is not cached.
"""

import asyncio
import time
from collections.abc import Awaitable, Callable
from typing import Generic, TypeVar

T = TypeVar("T")


class TTLCache(Generic[T]):
    def __init__(
        self,
        ttl_seconds: float,
        max_entries: int = 512,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self._ttl = ttl_seconds
        self._max_entries = max_entries
        self._clock = clock
        self._values: dict[str, tuple[float, T]] = {}
        self._loading: dict[str, asyncio.Future[T]] = {}

    async def get_or_load(self, key: str, load: Callable[[], Awaitable[T]]) -> tuple[T, bool]:
        """Returns `(value, hit)`. `hit` is True when no load ran for this caller."""
        while True:
            cached = self._values.get(key)
            if cached is not None and cached[0] > self._clock():
                return cached[1], True

            in_flight = self._loading.get(key)
            if in_flight is None:
                break
            try:
                return await asyncio.shield(in_flight), True
            except asyncio.CancelledError:
                task = asyncio.current_task()
                if in_flight.cancelled() and not (task and task.cancelling()):
                    # The request that was loading went away, not this one: try again.
                    continue
                raise

        future: asyncio.Future[T] = asyncio.get_running_loop().create_future()
        self._loading[key] = future
        try:
            value = await load()
        except Exception as error:
            future.set_exception(error)
            # Mark it retrieved, so asyncio does not warn when nobody was waiting.
            future.exception()
            raise
        else:
            future.set_result(value)
            self._store(key, value)
            return value, False
        finally:
            del self._loading[key]
            if not future.done():
                # The load was cancelled. Waiters see that and load for themselves.
                future.cancel()

    def clear(self) -> None:
        self._values.clear()

    def __len__(self) -> int:
        return len(self._values)

    def _store(self, key: str, value: T) -> None:
        now = self._clock()
        for stale in [k for k, (expires_at, _) in self._values.items() if expires_at <= now]:
            del self._values[stale]
        # A dict keeps insertion order, so the first keys are the oldest.
        while len(self._values) >= self._max_entries:
            del self._values[next(iter(self._values))]
        self._values[key] = (now + self._ttl, value)
