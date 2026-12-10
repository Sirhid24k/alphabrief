import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from app.settings import Settings
from tests.helpers import FakeReader


@pytest.fixture
def reader() -> FakeReader:
    return FakeReader()


@pytest.fixture
def client(reader: FakeReader):
    with TestClient(create_app(reader=reader, settings=Settings())) as test_client:
        yield test_client


class TestHealth:
    def test_reports_the_network_and_head_block(self, client: TestClient) -> None:
        response = client.get("/health")
        assert response.status_code == 200
        assert response.json() == {
            "ok": True,
            "network": "finney",
            "block": 9_688_647,
            "reason": None,
        }

    def test_reuses_the_block_for_a_few_seconds(
        self, client: TestClient, reader: FakeReader
    ) -> None:
        for _ in range(3):
            client.get("/health")
        assert reader.calls == ["head_block"]

    def test_stays_200_with_a_reason_when_the_chain_is_down(
        self, client: TestClient, reader: FakeReader
    ) -> None:
        reader.down = "head_block timed out after 20 s on finney"
        response = client.get("/health")
        assert response.status_code == 200
        assert response.json() == {
            "ok": False,
            "network": "finney",
            "block": None,
            "reason": "head_block timed out after 20 s on finney",
        }


class TestIndex:
    def test_describes_the_service(self, client: TestClient) -> None:
        body = client.get("/").json()
        assert body["read_only"] is True
        assert body["network"] == "finney"
        assert "/subnets/{netuid}/summary" in body["endpoints"]


class TestSubnets:
    def test_lists_every_subnet(self, client: TestClient) -> None:
        response = client.get("/subnets")
        subnets = response.json()

        assert response.status_code == 200
        assert len(subnets) == 137
        assert [s["netuid"] for s in subnets] == list(range(137))
        assert subnets[64] == {
            "netuid": 64,
            "name": "Chutes",
            "owner": "5FRYKhbmfXPDoHdUUDMx27E3HuMvAzwjzFMMq3rNurUhAyS9",
            "tempo": 360,
            "neurons": 256,
        }

    def test_root_has_no_owner_or_published_name(self, client: TestClient) -> None:
        root = client.get("/subnets").json()[0]
        assert root == {"netuid": 0, "name": None, "owner": None, "tempo": 100, "neurons": 64}

    def test_second_request_is_served_from_the_cache(
        self, client: TestClient, reader: FakeReader
    ) -> None:
        first = client.get("/subnets")
        second = client.get("/subnets")

        assert first.headers["x-cache"] == "miss"
        assert second.headers["x-cache"] == "hit"
        assert second.json() == first.json()
        assert reader.calls == ["list_subnets"]


class TestSummary:
    def test_returns_the_summary_of_a_subnet(self, client: TestClient) -> None:
        response = client.get("/subnets/64/summary")
        body = response.json()

        assert response.status_code == 200
        assert response.headers["x-cache"] == "miss"
        assert body["netuid"] == 64
        assert body["name"] == "Chutes"
        assert body["network"] == "finney"
        assert body["block"] == 9_688_648
        assert body["owner"] == "5FRYKhbmfXPDoHdUUDMx27E3HuMvAzwjzFMMq3rNurUhAyS9"
        assert (body["validators"], body["miners"], body["neurons"]) == (14, 15, 256)
        assert body["top10_validator_stake_share"] == pytest.approx(0.98857847)
        assert body["hhi_stake"] == pytest.approx(0.22199968)
        assert body["hhi_incentive"] == pytest.approx(0.10021646)
        assert body["total_stake_tao"] == pytest.approx(2_712_433.47845638 * 0.057327037199518725)

    def test_has_every_field_the_session_asked_for(self, client: TestClient) -> None:
        body = client.get("/subnets/64/summary").json()
        for field in (
            "netuid",
            "block",
            "validators",
            "miners",
            "total_stake_tao",
            "top10_validator_stake_share",
            "hhi_stake",
            "hhi_incentive",
            "owner",
        ):
            assert field in body

    def test_each_subnet_is_cached_on_its_own(self, client: TestClient, reader: FakeReader) -> None:
        client.get("/subnets/64/summary")
        client.get("/subnets/0/summary")
        again = client.get("/subnets/64/summary")

        assert again.headers["x-cache"] == "hit"
        assert reader.calls == ["metagraph(64)", "metagraph(0)"]

    def test_unknown_subnet_is_404_and_that_answer_is_cached_too(
        self, client: TestClient, reader: FakeReader
    ) -> None:
        first = client.get("/subnets/9999/summary")
        second = client.get("/subnets/9999/summary")

        assert first.status_code == 404
        assert first.json() == {
            "error": "subnet_not_found",
            "reason": "There is no subnet with netuid 9999 on finney.",
            "network": "finney",
        }
        assert second.status_code == 404
        assert second.headers["x-cache"] == "hit"
        assert reader.calls == ["metagraph(9999)"]

    @pytest.mark.parametrize("netuid", ["abc", "-1", "65536", "1.5"])
    def test_rejects_a_netuid_that_cannot_exist(
        self, client: TestClient, reader: FakeReader, netuid: str
    ) -> None:
        assert client.get(f"/subnets/{netuid}/summary").status_code == 422
        assert reader.calls == []


class TestChainDown:
    def test_data_endpoints_answer_503_with_the_reason(
        self, client: TestClient, reader: FakeReader
    ) -> None:
        reader.down = "metagraph(64) timed out after 20 s on finney"

        for path in ("/subnets/64/summary", "/subnets"):
            response = client.get(path)
            assert response.status_code == 503
            assert response.headers["retry-after"] == "30"
            assert response.json() == {
                "error": "chain_unavailable",
                "reason": "metagraph(64) timed out after 20 s on finney",
                "network": "finney",
            }

    def test_a_failure_is_not_cached(self, client: TestClient, reader: FakeReader) -> None:
        reader.down = "rpc down"
        assert client.get("/subnets/64/summary").status_code == 503

        reader.down = None
        recovered = client.get("/subnets/64/summary")
        assert recovered.status_code == 200
        assert recovered.headers["x-cache"] == "miss"

    def test_cached_answers_survive_an_outage(self, client: TestClient, reader: FakeReader) -> None:
        assert client.get("/subnets/64/summary").status_code == 200
        reader.down = "rpc down"
        assert client.get("/subnets/64/summary").status_code == 200


def test_closes_the_chain_connection_on_shutdown() -> None:
    reader = FakeReader()
    with TestClient(create_app(reader=reader, settings=Settings())):
        assert reader.closed is False
    assert reader.closed is True


def test_settings_come_from_the_environment(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("BT_NETWORK", " test ")
    monkeypatch.setenv("CHAIN_TIMEOUT_SECONDS", "7.5")
    monkeypatch.setenv("CACHE_TTL_SECONDS", "not a number")
    settings = Settings.from_env()

    assert settings.network == "test"
    assert settings.timeout_seconds == 7.5
    assert settings.cache_ttl_seconds == 300.0


def test_default_network_is_finney(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("BT_NETWORK", raising=False)
    assert Settings.from_env().network == "finney"
