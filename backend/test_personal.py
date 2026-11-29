from uuid import uuid4
from fastapi.testclient import TestClient
from backend.app import create_app


def test_measurements_preferences_export_and_explicit_deletion(tmp_path):
    db = tmp_path / "personal.db"
    c = TestClient(create_app(db))
    mid = str(uuid4())
    sid = str(uuid4())
    tid = str(uuid4())
    assert (
        c.put(
            "/api/measurements/" + mid,
            json={"day": "2026-01-01", "weight_kg": 75, "waist_cm": 80},
        ).status_code
        == 200
    )
    assert (
        c.put(
            "/api/measurements/" + mid, json={"day": "2026-01-02", "weight_kg": 74.5}
        ).status_code
        == 200
    )
    assert len(c.get("/api/measurements").json()) == 1
    assert (
        c.put(
            "/api/measurements/" + str(uuid4()), json={"day": "2026-01-01"}
        ).status_code
        == 422
    )
    assert (
        c.put(
            "/api/preferences",
            json={"anatomy_model": "FEMALE", "default_rest_seconds": 120},
        ).status_code
        == 200
    )
    c = TestClient(create_app(db))
    assert c.get("/api/preferences").json()["anatomy_model"] == "FEMALE"
    assert c.get("/api/measurements").json()[0]["weight_kg"] == 74.5
    assert (
        c.put(
            "/api/sessions/" + sid,
            json={
                "day": "2026-01-01",
                "sets": [
                    {"exercise_id": "bench", "reps": 10, "total_external_load_kg": 20}
                ],
            },
        ).status_code
        == 200
    )
    assert (
        c.put(
            "/api/templates/" + tid,
            json={
                "name": "Test",
                "exercises": [{"exercise_id": "bench", "sets": [{"reps": 10}]}],
            },
        ).status_code
        == 200
    )
    export = c.get("/api/export").json()
    assert export["schema_version"] == 1
    assert all(
        len(export["data"][k]) == 1
        for k in ["sessions", "sets", "templates", "measurements", "preferences"]
    )
    assert (
        c.request("DELETE", "/api/data", json={"confirmation": "no"}).status_code == 422
    )
    assert len(c.get("/api/sessions").json()) == 1
    assert (
        c.request(
            "DELETE", "/api/data", json={"confirmation": "DELETE MY A-JAX DATA"}
        ).status_code
        == 200
    )
    assert all(not values for values in c.get("/api/export").json()["data"].values())
    assert c.get("/api/preferences").json()["anatomy_model"] == "MALE"
    assert len(c.get("/api/exercises").json()) == 6


def test_measurement_delete_and_validation(tmp_path):
    c = TestClient(create_app(tmp_path / "db"))
    mid = str(uuid4())
    for bad in [-1, 0, 501]:
        assert (
            c.put(
                "/api/measurements/" + mid, json={"day": "2026-01-01", "weight_kg": bad}
            ).status_code
            == 422
        )
    assert (
        c.put(
            "/api/measurements/" + mid, json={"day": "2026-01-01", "arm_cm": 30}
        ).status_code
        == 200
    )
    assert c.delete("/api/measurements/" + mid).status_code == 200
    assert c.get("/api/measurements").json() == []
