import math

import pytest

from app.metrics import hhi, top_share


class TestHhi:
    def test_single_holder_is_one(self) -> None:
        assert hhi([42]) == 1.0

    def test_equal_holders_give_one_over_n(self) -> None:
        assert hhi([5, 5, 5, 5]) == pytest.approx(0.25)
        assert hhi([1] * 100) == pytest.approx(0.01)

    def test_known_distribution(self) -> None:
        # Shares 0.5, 0.3, 0.2: 0.25 + 0.09 + 0.04.
        assert hhi([50, 30, 20]) == pytest.approx(0.38)

    def test_zeros_do_not_change_the_result(self) -> None:
        assert hhi([50, 0, 30, 0, 20, 0]) == pytest.approx(hhi([50, 30, 20]))

    def test_scale_does_not_change_the_result(self) -> None:
        assert hhi([1, 2, 3]) == pytest.approx(hhi([1e15, 2e15, 3e15]))

    def test_empty_is_unmeasured(self) -> None:
        assert hhi([]) is None

    def test_all_zeros_is_unmeasured(self) -> None:
        assert hhi([0, 0, 0]) is None

    def test_accepts_a_generator(self) -> None:
        assert hhi(value for value in (3, 1)) == pytest.approx(0.625)

    def test_stays_within_zero_and_one(self) -> None:
        result = hhi([0.1, 0.7, 1e-12, 3.3])
        assert result is not None
        assert 0 < result <= 1

    @pytest.mark.parametrize("bad", [[1, -1], [math.nan], [math.inf, 1]])
    def test_rejects_negative_and_non_finite_values(self, bad: list[float]) -> None:
        with pytest.raises(ValueError):
            hhi(bad)


class TestTopShare:
    def test_takes_the_k_largest(self) -> None:
        assert top_share([10, 40, 20, 30], 2) == pytest.approx(0.7)

    def test_order_of_input_does_not_matter(self) -> None:
        assert top_share([1, 9], 1) == top_share([9, 1], 1) == pytest.approx(0.9)

    def test_k_larger_than_the_list_is_everything(self) -> None:
        assert top_share([1, 2, 3], 10) == 1.0

    def test_single_holder(self) -> None:
        assert top_share([7], 10) == 1.0

    def test_k_zero_is_nothing(self) -> None:
        assert top_share([1, 2, 3], 0) == 0.0

    def test_zeros_are_ignored(self) -> None:
        assert top_share([0, 0, 6, 4], 1) == pytest.approx(0.6)

    def test_empty_is_unmeasured(self) -> None:
        assert top_share([], 10) is None

    def test_all_zeros_is_unmeasured(self) -> None:
        assert top_share([0, 0], 10) is None

    def test_never_exceeds_one(self) -> None:
        result = top_share([0.1, 0.2, 0.3], 3)
        assert result is not None
        assert result <= 1.0

    def test_rejects_a_negative_k(self) -> None:
        with pytest.raises(ValueError):
            top_share([1, 2], -1)

    def test_rejects_negative_values(self) -> None:
        with pytest.raises(ValueError):
            top_share([1, -2], 1)
