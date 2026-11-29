"""Real catalog, isolated databases. Expected counts are hand-calculated."""

from pathlib import Path
from uuid import uuid4
import json
import sqlite3
import pytest
from fastapi.testclient import TestClient
from backend.app import create_app, load_catalog

PATH = Path(__file__).resolve().parents[1] / "data/catalog.metadata.json"
CAT = load_catalog(PATH)


def client(db):
    return TestClient(create_app(db, CAT))


def test_real_catalog_search_and_privacy(tmp_path):
    c = client(tmp_path / "db.sqlite3")
    rows = c.get("/api/exercises").json()
    assert len(rows) == len({x["id"] for x in rows}) == 873
    assert all("images" not in x and "instructions" not in x for x in rows)
    assert len(c.get("/api/exercises?muscle=chest&involvement=primary").json()) == 84
    assert len(c.get("/api/exercises?muscle=chest&involvement=secondary").json()) == 63
    found = c.get(
        "/api/exercises",
        params={
            "q": " bench press ",
            "equipment": "barbell",
            "level": "beginner",
            "category": "strength",
        },
    ).json()
    assert found and all(
        "bench press" in x["name"].lower() and x["equipment"] == "barbell"
        for x in found
    )
    assert c.get("/api/exercises?q=nonexistentabc").json() == []
    assert c.get("/api/exercises?involvement=invalid").status_code == 422


def test_real_lifecycle_and_independent_analytics(tmp_path):
    db = tmp_path / "nested/db.sqlite3"
    c = client(db)
    sid = str(uuid4())
    # Barbell bench: chest primary, shoulders/triceps secondary. Curl: biceps primary.
    bench = "Barbell_Bench_Press_-_Medium_Grip"
    curl = "Barbell_Curl"
    assert CAT[bench]["primary"] == "chest" and set(CAT[bench]["secondary"]) == {
        "shoulders",
        "triceps",
    }
    payload = {
        "day": "2026-02-03",
        "sets": [
            {"exercise_id": bench, "reps": 8, "total_external_load_kg": 60},
            {"exercise_id": bench, "reps": 6, "total_external_load_kg": 65},
            {"exercise_id": curl, "reps": 12, "total_external_load_kg": 20},
            {
                "exercise_id": bench,
                "reps": 5,
                "total_external_load_kg": 70,
                "completed": False,
            },
        ],
    }
    for _ in range(2):
        assert c.put("/api/sessions/" + sid, json=payload).status_code == 200
    c = client(db)
    assert len(c.get("/api/sessions/" + sid).json()["sets"]) == 4
    a = c.get("/api/analytics").json()
    assert a["completed_sets"] == 3
    assert a["muscles"]["chest"]["direct_sets"] == 2
    assert a["muscles"]["triceps"]["indirect_sets"] == 2
    assert a["muscles"]["shoulders"]["direct_sets"] == 0
    assert a["muscles"]["biceps"]["direct_sets"] == 1
    assert a["muscles"]["biceps"]["heatmap_score"] == 50
    assert a["exercises"][bench]["external_load_volume_kg"] == 870  # 8*60 + 6*65
    assert a["exercises"][curl]["external_load_volume_kg"] == 240
    assert c.get("/api/analytics?start=2026-02-04").json()["completed_sets"] == 0
    invalid = {**payload, "sets": [dict(payload["sets"][0], exercise_id="missing")]}
    assert c.put("/api/sessions/" + sid, json=invalid).status_code == 422
    assert c.get("/api/analytics").json() == a
    payload["sets"] = payload["sets"][:1]
    assert c.put("/api/sessions/" + sid, json=payload).status_code == 200
    assert client(db).get("/api/analytics").json()["completed_sets"] == 1
    assert c.delete("/api/sessions/" + sid).status_code == 200
    assert client(db).get("/api/sessions/" + sid).status_code == 404
    with sqlite3.connect(db) as con:
        assert con.execute("SELECT count(*) FROM sets").fetchone()[0] == 0


@pytest.mark.parametrize(
    "mutate",
    [
        lambda rows: rows.append(rows[0]),
        lambda rows: rows[0].update(primaryMuscles=["invented"]),
        lambda rows: rows[0].update(secondaryMuscles=["chest", "chest"]),
        lambda rows: rows[0].update(id=""),
    ],
)
def test_catalog_rejects_corruption(tmp_path, mutate):
    rows = json.loads(PATH.read_text())
    mutate(rows)
    p = tmp_path / "catalog.json"
    p.write_text(json.dumps(rows))
    with pytest.raises(ValueError):
        load_catalog(p)


def test_transaction_rolls_back_on_storage_failure(tmp_path):
    db = tmp_path / "atomic.sqlite3"
    c = client(db)
    sid = str(uuid4())
    data = {
        "day": "2026-01-01",
        "sets": [
            {"exercise_id": "Barbell_Curl", "reps": 10, "total_external_load_kg": 20}
        ],
    }
    assert c.put("/api/sessions/" + sid, json=data).status_code == 200
    with sqlite3.connect(db) as con:
        con.execute(
            "CREATE TRIGGER reject_insert BEFORE INSERT ON sets BEGIN SELECT RAISE(ABORT, 'test failure'); END"
        )
    with pytest.raises(sqlite3.IntegrityError):
        c.put("/api/sessions/" + sid, json={**data, "day": "2026-02-01"})
    saved = c.get("/api/sessions/" + sid).json()
    assert saved["day"] == "2026-01-01" and len(saved["sets"]) == 1


def test_manifest_and_reviewed_metadata_integrity():
    import hashlib
    from backend.app import load_verified_catalog

    # Full projection equality was verified at the private export boundary.
    # This fixed digest independently anchors the reviewed public snapshot.
    expected = "78fb25eb7a90173132f7bb08c1b2d9f47c181a1ccf2e3f76eb49d130c74dde3c"
    manifest = json.loads(PATH.with_name("catalog.manifest.json").read_text())
    assert manifest["metadata_sha256"] == expected
    assert hashlib.sha256(PATH.read_bytes()).hexdigest() == expected
    rows = json.loads(PATH.read_text())
    assert len(rows) == len({row["id"] for row in rows}) == 873
    fields = {
        "id", "name", "primaryMuscles", "secondaryMuscles", "equipment",
        "level", "category", "mechanic", "force",
    }
    assert all(set(row) == fields for row in rows)
    assert len(load_verified_catalog(PATH)) == 873


def test_server_paths_do_not_depend_on_working_directory(tmp_path, monkeypatch):
    import runpy

    root = PATH.parents[1]
    monkeypatch.chdir(tmp_path)
    monkeypatch.setenv("AJAX_DB_PATH", str(tmp_path / "isolated.sqlite3"))
    app = runpy.run_path(str(root / "backend/server.py"))["app"]
    c = TestClient(app)
    assert len(c.get("/api/exercises").json()) == 873
    assert c.get("/api/sessions").json() == []
    assert (tmp_path / "isolated.sqlite3").is_file()


OVERLAP_IDS = [
    "All_Fours_Quad_Stretch",
    "Barbell_Step_Ups",
    "Bent-Arm_Barbell_Pullover",
    "Clean_and_Press",
    "Hurdle_Hops",
    "Kneeling_Hip_Flexor",
    "Snatch_Deadlift",
    "Split_Snatch",
    "Upper_Back_Stretch",
]


@pytest.mark.parametrize("exercise_id", OVERLAP_IDS)
def test_real_overlap_filter_gives_primary_precedence(tmp_path, exercise_id):
    raw = next(r for r in json.loads(PATH.read_text()) if r["id"] == exercise_id)
    muscle = raw["primaryMuscles"][0]
    assert muscle in raw["secondaryMuscles"]
    c = client(tmp_path / "overlap.sqlite3")
    for role, expected in [("primary", True), ("secondary", False), ("all", True)]:
        rows = c.get(
            "/api/exercises", params={"muscle": muscle, "involvement": role}
        ).json()
        assert (exercise_id in [r["id"] for r in rows]) == expected
    unfiltered = next(
        r for r in c.get("/api/exercises").json() if r["id"] == exercise_id
    )
    assert unfiltered["secondary"] == raw["secondaryMuscles"]
    for secondary in set(raw["secondaryMuscles"]) - {muscle}:
        matches = c.get(
            "/api/exercises", params={"muscle": secondary, "involvement": "secondary"}
        ).json()
        assert exercise_id in [r["id"] for r in matches]


def test_overlap_fixture_covers_all_affected_records():
    source = json.loads(PATH.read_text())
    assert {
        r["id"] for r in source if r["primaryMuscles"][0] in r["secondaryMuscles"]
    } == set(OVERLAP_IDS)
    assert len(OVERLAP_IDS) == 9
