from fastapi.testclient import TestClient
import pytest

from backend.api import app


HEADERS = {"x-noxis": "local"}


@pytest.fixture(scope="module")
def client(tmp_path_factory):

    path = tmp_path_factory.mktemp("noxis")

    import os

    previous = os.environ.get("NOXIS_DB")

    os.environ["NOXIS_DB"] = str(
        path / "test.sqlite3"
    )

    try:

        with TestClient(app) as client:
            yield client

    finally:

        if previous is None:
            os.environ.pop("NOXIS_DB", None)
        else:
            os.environ["NOXIS_DB"] = previous


def test_health(client):

    response = client.get("/api/health")

    assert response.status_code == 200, response.text
    assert response.json()["features"] == 42


def test_schema(client):

    data = client.get("/api/schema").json()

    assert len(data["features"]) == 42
    assert len(data["classes"]) == 10


def test_models(client):

    response = client.get("/api/models")

    assert response.status_code == 200, response.text

    assert response.json()[
        "v2_validation"
    ]["selected_model"] == "xgboost_hierarchical"


def test_overview(client):

    response = client.get("/api/overview")

    assert response.status_code == 200, response.text


def test_telemetry(client):

    response = client.get("/api/telemetry")

    assert response.status_code == 200, response.text
    assert "cpu_percent" in response.json()


def test_replay(client):

    response = client.get("/api/replay/0")

    assert response.status_code == 200, response.text
    assert len(response.json()["record"]) == 42


def test_replay_invalid_index(client):

    assert client.get(
        "/api/replay/99999999"
    ).status_code == 404


def test_case_lifecycle(client):

    sample = client.get("/api/replay/0").json()

    response = client.post(
        "/api/analyze",
        json={
            "record": sample["record"],
            "save": True
        },
        headers=HEADERS
    )

    assert response.status_code == 200, response.text

    result = response.json()

    case_id = result["case"]["id"]

    assert "primary" in result["analysis"]
    assert "neural" in result["analysis"]
    assert "anomaly" in result["analysis"]

    response = client.get(
        f"/api/cases/{case_id}"
    )

    assert response.status_code == 200, response.text

    response = client.patch(
        f"/api/cases/{case_id}",
        headers=HEADERS,
        json={
            "status": "Resolved",
            "notes": "Verification test"
        }
    )

    assert response.status_code == 200, response.text
    assert response.json()["status"] == "Resolved"

    response = client.get(
        f"/api/cases/{case_id}/export"
    )

    assert response.status_code == 200, response.text

    assert response.json()["format"] == (
        "NOXIS-EVIDENCE-2.0"
    )

    response = client.delete(
        f"/api/cases/{case_id}",
        headers=HEADERS
    )

    assert response.status_code == 200, response.text

    assert client.get(
        f"/api/cases/{case_id}"
    ).status_code == 404


def test_invalid_record(client):

    response = client.post(
        "/api/analyze",
        json={"record": {}},
        headers=HEADERS
    )

    assert response.status_code == 422


def test_missing_local_header(client):

    response = client.post(
        "/api/analyze",
        json={"record": {}}
    )

    assert response.status_code == 403


def test_cross_origin(client):

    response = client.post(
        "/api/analyze",
        headers={
            **HEADERS,
            "origin": "https://external.invalid"
        },
        json={"record": {}}
    )

    assert response.status_code == 403


def test_invalid_host(client):

    response = client.get(
        "/api/health",
        headers={"host": "external.invalid"}
    )

    assert response.status_code == 400


def test_batch(client):

    sample = client.get("/api/replay/0").json()

    response = client.post(
        "/api/batch",
        headers=HEADERS,
        json={
            "records": [
                sample["record"],
                {}
            ]
        }
    )

    assert response.status_code == 200, response.text

    results = response.json()["results"]

    assert results[0]["status"] == "ok"
    assert results[1]["status"] == "invalid"


def test_replay_analysis(client):

    response = client.post(
        "/api/replay/analyze",
        headers=HEADERS,
        json={"index": 0, "save": False}
    )

    assert response.status_code == 200, response.text
    assert response.json()["live"] is False


def test_oversized_request(client):

    response = client.post(
        "/api/analyze",
        headers={
            **HEADERS,
            "content-type": "application/json"
        },
        content=b"x" * (2 * 1024 * 1024 + 1)
    )

    assert response.status_code == 413
