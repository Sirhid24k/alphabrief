"""Concentration metrics. Pure functions: no I/O, no clock.

Both return a fraction between 0 and 1, or None when there is nothing to
measure (no values, or values that add up to zero). None is deliberate: a
subnet with no stake is not "perfectly spread out", it is unmeasured.
"""

import math
from collections.abc import Iterable


def _clean(values: Iterable[float]) -> list[float]:
    cleaned = [float(value) for value in values]
    for value in cleaned:
        if not math.isfinite(value):
            raise ValueError("values must be finite numbers")
        if value < 0:
            raise ValueError("values must not be negative")
    return cleaned


def hhi(values: Iterable[float]) -> float | None:
    """Herfindahl-Hirschman index: the sum of squared shares.

    1.0 means one holder has everything. 1/n means n holders hold equal parts.
    Zeros do not change the result. This is the 0 to 1 form, not the 0 to
    10,000 form used in antitrust reports.
    """
    cleaned = _clean(values)
    total = math.fsum(cleaned)
    if total <= 0:
        return None
    return math.fsum((value / total) ** 2 for value in cleaned)


def top_share(values: Iterable[float], k: int) -> float | None:
    """Share of the total held by the k largest values."""
    if k < 0:
        raise ValueError("k must not be negative")
    cleaned = _clean(values)
    total = math.fsum(cleaned)
    if total <= 0:
        return None
    largest = sorted(cleaned, reverse=True)[:k]
    return min(1.0, math.fsum(largest) / total)
