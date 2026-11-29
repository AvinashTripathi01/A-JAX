from uuid import uuid4
import sqlite3
from fastapi.testclient import TestClient
from backend.app import create_app


def test_execution_draft_skipped_completion_and_edit(tmp_path):
    db = tmp_path / "sessions.db"
    c = TestClient(create_app(db))
    sid = str(uuid4())
    data = {
        "name": "Test session",
        "day": "2026-03-01",
        "status": "draft",
        "planned_sets": 3,
        "sets": [
            {
                "exercise_id": "bench",
                "reps": 8,
                "total_external_load_kg": 40,
                "completed": True,
                "planned_reps": 10,
                "planned_load_kg": 40,
                "rest_seconds": 60,
            },
            {
                "exercise_id": "bench",
                "reps": 0,
                "total_external_load_kg": 40,
                "completed": False,
                "skipped": True,
            },
            {
                "exercise_id": "row",
                "reps": 4,
                "total_external_load_kg": 20,
                "completed": False,
            },
        ],
    }
    assert c.put("/api/sessions/" + sid, json=data).status_code == 200
    assert c.get("/api/analytics").json()["completed_sets"] == 0
    restored = TestClient(create_app(db)).get("/api/sessions/" + sid).json()
    assert restored["sets"][0]["planned_reps"] == 10 and restored["sets"][1]["skipped"]
    assert c.get("/api/sessions").json()[0]["status"] == "draft"
    data["status"] = "completed"
    for _ in range(2):
        assert c.put("/api/sessions/" + sid, json=data).status_code == 200
    assert len(c.get("/api/sessions").json()) == 1
    assert c.get("/api/analytics").json()["completed_sets"] == 1
    data["sets"][2]["completed"] = True
    assert c.put("/api/sessions/" + sid, json=data).status_code == 200
    assert c.get("/api/analytics").json()["completed_sets"] == 2
    data["sets"][1]["completed"] = True
    assert c.put("/api/sessions/" + sid, json=data).status_code == 422
    assert c.get("/api/analytics").json()["completed_sets"] == 2


def test_additive_migration_preserves_existing_sessions(tmp_path):
    db = tmp_path / "old.db"
    sid = str(uuid4())
    with sqlite3.connect(db) as c:
        c.executescript(
            "CREATE TABLE sessions(id TEXT PRIMARY KEY,day TEXT NOT NULL);CREATE TABLE sets(session_id TEXT,position INTEGER,exercise_id TEXT,reps INTEGER,load_kg REAL,completed INTEGER,PRIMARY KEY(session_id,position));"
        )
        c.execute("INSERT INTO sessions VALUES (?,?)", (sid, "2026-01-01"))
        c.execute("INSERT INTO sets VALUES (?,0,'bench',10,40,1)", (sid,))
    c = TestClient(create_app(db))
    saved = c.get("/api/sessions/" + sid).json()
    assert saved["status"] == "completed" and saved["name"] == "Workout"
    assert (
        c.get("/api/analytics").json()["exercises"]["bench"]["external_load_volume_kg"]
        == 400
    )
