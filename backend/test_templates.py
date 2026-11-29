from uuid import uuid4
from fastapi.testclient import TestClient
from backend.app import create_app


def plan():
    return {
        "name": "Upper body",
        "exercises": [
            {
                "exercise_id": "bench",
                "sets": [{"reps": 8, "total_external_load_kg": 40, "rest_seconds": 120}]
                * 3,
            },
            {
                "exercise_id": "row",
                "sets": [
                    {"reps": 12, "total_external_load_kg": 20, "rest_seconds": 60}
                ],
            },
        ],
    }


def test_template_lifecycle(tmp_path):
    db = tmp_path / "plans.db"
    c = TestClient(create_app(db))
    sid = str(uuid4())
    duplicate = str(uuid4())
    data = plan()
    for _ in range(2):
        assert c.put("/api/templates/" + sid, json=data).status_code == 200
    assert len(c.get("/api/templates").json()) == 1
    data["exercises"].reverse()
    data["name"] = "Pull first"
    data["exercises"][0]["sets"][0]["reps"] = 15
    assert c.put("/api/templates/" + sid, json=data).status_code == 200
    rows = TestClient(create_app(db)).get("/api/templates").json()
    assert rows[0]["exercises"][0]["exercise_id"] == "row"
    assert rows[0]["exercises"][0]["sets"][0]["reps"] == 15
    assert (
        c.put("/api/templates/" + duplicate, json={**data, "name": "Copy"}).status_code
        == 200
    )
    assert len(c.get("/api/templates").json()) == 2
    assert c.delete("/api/templates/" + sid).status_code == 200
    assert c.get("/api/templates").json()[0]["id"] == duplicate
    assert c.get("/api/analytics").json()["completed_sets"] == 0


def test_plan_validation_is_atomic(tmp_path):
    c = TestClient(create_app(tmp_path / "db"))
    sid = str(uuid4())
    data = plan()
    assert c.put("/api/templates/" + sid, json=data).status_code == 200
    for bad in [
        {**data, "name": " "},
        {**data, "exercises": []},
        {**data, "exercises": data["exercises"] * 2},
        {**data, "exercises": [{"exercise_id": "missing", "sets": [{"reps": 10}]}]},
        {**data, "exercises": [{"exercise_id": "bench", "sets": [{"reps": -1}]}]},
    ]:
        assert c.put("/api/templates/" + sid, json=bad).status_code == 422
    assert c.get("/api/templates").json()[0]["name"] == "Upper body"
