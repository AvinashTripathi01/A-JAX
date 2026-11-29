from fastapi.testclient import TestClient
from backend.app import create_app
import pytest

SID = "11111111-1111-4111-8111-111111111111"
SID2 = "22222222-2222-4222-8222-222222222222"


def fixture():
    return {
        "day": "2026-01-01",
        "sets": [{"exercise_id": "bench", "reps": 10, "total_external_load_kg": 40}] * 3
        + [{"exercise_id": "row", "reps": 8, "total_external_load_kg": 50}] * 2
        + [
            {
                "exercise_id": "curl",
                "reps": 10,
                "total_external_load_kg": 10,
                "completed": False,
            }
        ],
    }


@pytest.fixture
def client(tmp_path):
    return TestClient(create_app(tmp_path / "test.sqlite3"))


def save(c, sid=SID, data=None):
    return c.put("/api/sessions/" + sid, json=fixture() if data is None else data)


def stats(c, params=None):
    return c.get("/api/analytics", params=params).json()


def test_empty(client):
    a = stats(client)
    assert a["completed_sets"] == 0 and all(
        m["heatmap_score"] == 0 for m in a["muscles"].values()
    )


def test_controlled_counts(client):
    assert save(client).status_code == 200
    a = stats(client)
    m = a["muscles"]
    assert a["completed_sets"] == 5
    assert m["chest"]["direct_sets"] == 3 and m["chest"]["indirect_sets"] == 0
    assert m["triceps"]["indirect_sets"] == 3 and m["triceps"]["direct_sets"] == 0
    assert (
        m["middle back"]["direct_sets"] == 2
        and m["biceps"]["indirect_sets"] == 2
        and m["biceps"]["direct_sets"] == 0
    )
    assert a["exercises"]["bench"]["external_load_volume_kg"] == 1200
    assert a["exercises"]["row"]["external_load_volume_kg"] == 800
    assert "curl" not in a["exercises"]
    assert (
        m["chest"]["heatmap_score"] == 100 and m["middle back"]["heatmap_score"] == 67
    )


def test_repeat_idempotent(client):
    assert save(client).status_code == 200 and save(client).status_code == 200
    assert stats(client)["completed_sets"] == 5


def test_replace_delete(client):
    save(client)
    d = fixture()
    d["sets"] = d["sets"][:1]
    assert (
        save(client, data=d).status_code == 200 and stats(client)["completed_sets"] == 1
    )
    assert client.delete("/api/sessions/" + SID).status_code == 200
    assert (
        stats(client)["completed_sets"] == 0
        and client.get("/api/sessions/" + SID).status_code == 404
    )


def test_restart_persists(tmp_path):
    db = tmp_path / "restart.db"
    a = TestClient(create_app(db))
    save(a)
    b = TestClient(create_app(db))
    assert b.get("/api/sessions/" + SID).json()["sets"][0]["reps"] == 10
    assert stats(b)["completed_sets"] == 5


def test_date_range_frequency(client):
    save(client)
    d = fixture()
    d["day"] = "2026-01-05"
    save(client, SID2, d)
    a = stats(client)
    assert (
        a["muscles"]["chest"]["sessions"] == 2
        and a["muscles"]["chest"]["last_trained"] == "2026-01-05"
    )
    assert (
        stats(client, {"start": "2026-01-05", "end": "2026-01-05"})["completed_sets"]
        == 5
    )
    assert (
        client.get("/api/analytics?start=2026-02-01&end=2026-01-01").status_code == 422
    )


@pytest.mark.parametrize(
    "field,value",
    [
        ("reps", -1),
        ("reps", 2.5),
        ("total_external_load_kg", -10),
        ("exercise_id", "unknown"),
    ],
)
def test_validation(client, field, value):
    d = fixture()
    d["sets"][0][field] = value
    assert save(client, data=d).status_code == 422
    assert stats(client)["completed_sets"] == 0


def test_catalog_filter(client):
    assert [x["id"] for x in client.get("/api/exercises?muscle=chest").json()] == [
        "bench"
    ]
    assert client.get("/api/exercises?muscle=neck").json()[0]["id"] == "neck"
    assert client.get("/api/exercises?muscle=invalid").status_code == 422


def test_neck_text_only(client):
    save(
        client,
        data={
            "day": "2026-01-01",
            "sets": [{"exercise_id": "neck", "reps": 10, "total_external_load_kg": 0}],
        },
    )
    a = stats(client)
    assert (
        a["muscles"]["neck"]["direct_sets"] == 1
        and a["exercises"]["neck"]["external_load_volume_kg"] == 0
    )
