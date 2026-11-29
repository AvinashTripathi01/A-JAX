"""Expected totals calculated on paper, without using production calculation helpers."""

from uuid import uuid4
from fastapi.testclient import TestClient
from backend.app import create_app


def test_distributions_progression_records_and_adherence(tmp_path):
    c = TestClient(create_app(tmp_path / "analytics.db"))

    def save(day, sets, planned=0, status="completed"):
        data = {"day": day, "planned_sets": planned, "status": status, "sets": sets}
        assert c.put("/api/sessions/" + str(uuid4()), json=data).status_code == 200

    def item(ex, reps, load, done=True, planned=None):
        return {
            "exercise_id": ex,
            "reps": reps,
            "total_external_load_kg": load,
            "completed": done,
            "planned_reps": planned,
        }

    save(
        "2026-01-31",
        [
            item("bench", 10, 40, planned=10),
            item("bench", 8, 50, planned=10),
            item("row", 8, 30, False, 8),
        ],
        3,
    )
    save("2026-02-01", [item("bench", 5, 60, planned=5), item("row", 12, 30)], 1)
    save("2026-02-01", [item("curl", 10, 15)])  # Same day, second session.
    save("2026-02-03", [item("bench", 100, 100)], status="draft")
    a = c.get("/api/analytics?end=2026-02-01").json()
    assert a["completed_sets"] == 5
    assert a["external_load_volume_kg"] == 1610  # 400+400+300+360+150
    assert (
        a["muscles"]["chest"]["sessions"] == 2
        and a["muscles"]["chest"]["training_days"] == 2
    )
    assert (
        a["muscles"]["biceps"]["direct_sets"] == 1
        and a["muscles"]["biceps"]["indirect_sets"] == 1
    )
    assert a["consistency"] == {
        "training_sessions": 3,
        "active_days": 2,
        "active_weeks": 1,
        "longest_day_streak": 2,
        "current_day_streak": 2,
    }
    assert (
        a["adherence"]["planned_sets"] == 4
        and a["adherence"]["completed_planned_sets"] == 3
        and a["adherence"]["percent"] == 75
    )
    assert [(p["period"], p["completed_sets"]) for p in a["monthly"]] == [
        ("2026-01", 2),
        ("2026-02", 3),
    ]
    assert (
        a["weekly"][0]["period"] == "2026-W05" and a["weekly"][0]["completed_sets"] == 5
    )
    assert a["monthly"][1]["muscles"]["shoulders"]["indirect_sets"] == 1
    bench = a["exercises"]["bench"]
    assert (
        bench["max_load_kg"] == 60
        and bench["max_reps"] == 10
        and bench["best_set_volume_kg"] == 400
    )
    assert [(p["day"], p["external_load_volume_kg"]) for p in bench["progression"]] == [
        ("2026-01-31", 800),
        ("2026-02-01", 300),
    ]
    selected = c.get("/api/analytics?start=2026-02-01&end=2026-02-01").json()
    assert (
        selected["external_load_volume_kg"] == 810
        and selected["adherence"]["percent"] == 100
    )
    assert (
        c.get("/api/analytics?start=2027-01-01").json()["adherence"]["percent"] is None
    )


def test_overlap_has_primary_precedence_and_zero_load_counts(tmp_path):
    cat = {"x": ("Overlap", "chest", ("chest", "triceps"))}
    c = TestClient(create_app(tmp_path / "db", cat))
    assert (
        c.put(
            "/api/sessions/" + str(uuid4()),
            json={
                "day": "2026-01-01",
                "sets": [{"exercise_id": "x", "reps": 10, "total_external_load_kg": 0}],
            },
        ).status_code
        == 200
    )
    a = c.get("/api/analytics").json()
    assert (
        a["muscles"]["chest"]["direct_sets"] == 1
        and a["muscles"]["chest"]["indirect_sets"] == 0
    )
    assert a["completed_sets"] == 1 and a["external_load_volume_kg"] == 0
