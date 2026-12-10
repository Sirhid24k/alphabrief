import asyncio

import pytest

from app.cache import TTLCache


class Clock:
    def __init__(self) -> None:
        self.now = 0.0

    def __call__(self) -> float:
        return self.now


class Loader:
    """Counts loads. Each load returns its own number, so tests can tell them apart."""

    def __init__(self, delay: float = 0.0, error: Exception | None = None) -> None:
        self.count = 0
        self.delay = delay
        self.error = error

    async def __call__(self) -> int:
        self.count += 1
        if self.delay:
            await asyncio.sleep(self.delay)
        if self.error:
            raise self.error
        return self.count


def test_serves_from_memory_until_the_ttl_passes() -> None:
    async def scenario() -> None:
        clock, loader = Clock(), Loader()
        cache: TTLCache[int] = TTLCache(300, clock=clock)

        assert await cache.get_or_load("k", loader) == (1, False)
        clock.now = 299.9
        assert await cache.get_or_load("k", loader) == (1, True)
        clock.now = 300.0
        assert await cache.get_or_load("k", loader) == (2, False)
        assert loader.count == 2

    asyncio.run(scenario())


def test_keys_are_independent() -> None:
    async def scenario() -> None:
        cache: TTLCache[int] = TTLCache(300)
        loader = Loader()
        assert await cache.get_or_load("a", loader) == (1, False)
        assert await cache.get_or_load("b", loader) == (2, False)
        assert await cache.get_or_load("a", loader) == (1, True)

    asyncio.run(scenario())


def test_callers_at_the_same_time_share_one_load() -> None:
    async def scenario() -> None:
        cache: TTLCache[int] = TTLCache(300)
        loader = Loader(delay=0.02)
        results = await asyncio.gather(*(cache.get_or_load("k", loader) for _ in range(5)))

        assert loader.count == 1
        assert [value for value, _ in results] == [1] * 5
        assert sorted(hit for _, hit in results) == [False, True, True, True, True]

    asyncio.run(scenario())


def test_a_failed_load_is_not_cached() -> None:
    async def scenario() -> None:
        cache: TTLCache[int] = TTLCache(300)
        with pytest.raises(RuntimeError, match="rpc down"):
            await cache.get_or_load("k", Loader(error=RuntimeError("rpc down")))
        assert len(cache) == 0
        assert await cache.get_or_load("k", Loader()) == (1, False)

    asyncio.run(scenario())


def test_waiters_see_the_failure_of_the_load_they_waited_for() -> None:
    async def scenario() -> None:
        cache: TTLCache[int] = TTLCache(300)
        loader = Loader(delay=0.02, error=RuntimeError("rpc down"))
        results = await asyncio.gather(
            *(cache.get_or_load("k", loader) for _ in range(3)), return_exceptions=True
        )
        assert loader.count == 1
        assert all(isinstance(result, RuntimeError) for result in results)

    asyncio.run(scenario())


def test_a_cancelled_load_does_not_fail_the_callers_waiting_on_it() -> None:
    async def scenario() -> None:
        cache: TTLCache[int] = TTLCache(300)
        loader = Loader(delay=0.05)
        first = asyncio.create_task(cache.get_or_load("k", loader))
        await asyncio.sleep(0.01)
        second = asyncio.create_task(cache.get_or_load("k", loader))
        await asyncio.sleep(0.01)

        first.cancel()
        with pytest.raises(asyncio.CancelledError):
            await first
        # The second caller loads for itself instead of inheriting the cancellation.
        assert await second == (2, False)

    asyncio.run(scenario())


def test_none_is_a_value_that_can_be_cached() -> None:
    async def scenario() -> None:
        cache: TTLCache[None] = TTLCache(300)
        calls = 0

        async def load() -> None:
            nonlocal calls
            calls += 1

        assert await cache.get_or_load("missing", load) == (None, False)
        assert await cache.get_or_load("missing", load) == (None, True)
        assert calls == 1

    asyncio.run(scenario())


def test_drops_the_oldest_entries_past_the_size_limit() -> None:
    async def scenario() -> None:
        cache: TTLCache[int] = TTLCache(300, max_entries=2)
        loader = Loader()
        for key in ("a", "b", "c"):
            await cache.get_or_load(key, loader)
        assert len(cache) == 2
        assert (await cache.get_or_load("c", loader))[1] is True
        assert (await cache.get_or_load("a", loader))[1] is False

    asyncio.run(scenario())


def test_expired_entries_are_removed_on_the_next_write() -> None:
    async def scenario() -> None:
        clock = Clock()
        cache: TTLCache[int] = TTLCache(10, clock=clock)
        loader = Loader()
        await cache.get_or_load("a", loader)
        clock.now = 11
        await cache.get_or_load("b", loader)
        assert len(cache) == 1

    asyncio.run(scenario())
