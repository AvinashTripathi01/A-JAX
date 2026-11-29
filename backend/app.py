"""Local-first A-JAX API. Explicit transactions; no legacy data imports."""

from contextlib import closing
from datetime import date
from pathlib import Path
import sqlite3
import json
import hashlib
from typing import Literal
from uuid import UUID

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, ConfigDict, Field, model_validator, field_validator

GROUPS = (
    "chest",
    "shoulders",
    "biceps",
    "triceps",
    "forearms",
    "abdominals",
    "obliques",
    "lats",
    "traps",
    "lower back",
    "glutes",
    "quadriceps",
    "hamstrings",
    "calves",
    "middle back",
    "adductors",
    "abductors",
    "neck",
)
# Synthetic catalog fixtures, not a claim that all source records have been biomechanically reviewed.
CATALOG = {
    "bench": ("Bench press", "chest", ("shoulders", "triceps")),
    "row": ("Row", "middle back", ("biceps", "lats")),
    "pulldown": ("Lat pulldown", "lats", ("biceps",)),
    "squat": ("Squat", "quadriceps", ("glutes", "hamstrings")),
    "curl": ("Biceps curl", "biceps", ()),
    "neck": ("Neck flexion", "neck", ()),
}


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class SetRecord(StrictModel):
    exercise_id: str
    reps: int = Field(ge=0, le=1000, strict=True)
    total_external_load_kg: float = Field(
        ge=0, le=2000, allow_inf_nan=False, strict=True
    )
    completed: bool = Field(default=True, strict=True)
    skipped: bool = Field(default=False, strict=True)
    rest_seconds: int = Field(default=90, ge=0, le=3600, strict=True)
    planned_reps: int | None = Field(default=None, ge=1, le=1000, strict=True)
    planned_load_kg: float | None = Field(
        default=None, ge=0, le=2000, allow_inf_nan=False, strict=True
    )

    @model_validator(mode="after")
    def validate_set(self):
        if self.completed and self.skipped:
            raise ValueError("A skipped set cannot be completed")
        if self.completed and self.reps == 0:
            raise ValueError("Completed sets require positive repetitions")
        return self


class Session(StrictModel):
    day: date
    name: str = Field(default="Workout", min_length=1, max_length=100)
    status: Literal["draft", "completed"] = "completed"
    template_id: UUID | None = None
    planned_sets: int = Field(default=0, ge=0, le=500, strict=True)

    @field_validator("name")
    @classmethod
    def name_not_blank(cls, value):
        if not value.strip():
            raise ValueError("Name is required")
        return value.strip()

    sets: list[SetRecord] = Field(min_length=1, max_length=500)


def load_catalog(path: Path):
    records = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(records, list) or not records:
        raise ValueError("Catalog must be a nonempty list")
    catalog = {}
    for row in records:
        primary, secondary = row["primaryMuscles"], row["secondaryMuscles"]
        if (
            len(primary) != 1
            or not isinstance(secondary, list)
            or len(set(secondary)) != len(secondary)
            or any(g not in GROUPS for g in (*primary, *secondary))
        ):
            raise ValueError(f"Invalid muscle mapping: {row['id']}")
        if (
            not isinstance(row["id"], str)
            or not row["id"].strip()
            or not row["name"].strip()
            or row["id"] in catalog
        ):
            raise ValueError(f"Invalid exercise ID: {row['id']}")
        catalog[row["id"]] = {
            "id": row["id"],
            "name": row["name"],
            "primary": primary[0],
            "secondary": secondary,
            **{
                k: row.get(k)
                for k in ("equipment", "level", "category", "force", "mechanic")
            },
        }
    return catalog


def load_verified_catalog(path: Path):
    manifest = json.loads(path.with_name("catalog.manifest.json").read_text())
    if hashlib.sha256(path.read_bytes()).hexdigest() != manifest["metadata_sha256"]:
        raise ValueError(
            "Catalog digest mismatch; review metadata before updating the manifest"
        )
    catalog = load_catalog(path)
    if len(catalog) != manifest["records"]:
        raise ValueError("Catalog record count mismatch")
    return catalog


def create_app(db: str | Path, catalog=None, *, allowed_origins=None) -> FastAPI:
    catalog = CATALOG if catalog is None else catalog
    catalog = {
        k: v
        if isinstance(v, dict)
        else {
            "id": k,
            "name": v[0],
            "primary": v[1],
            "secondary": list(v[2]),
            "equipment": None,
            "level": None,
            "category": None,
            "force": None,
            "mechanic": None,
        }
        for k, v in catalog.items()
    }
    db = Path(db).expanduser().resolve()
    db.parent.mkdir(parents=True, exist_ok=True)

    def connect():
        connection = sqlite3.connect(db, timeout=5)
        connection.row_factory = sqlite3.Row
        connection.execute("PRAGMA foreign_keys = ON")
        return connection

    with closing(connect()) as c, c:
        c.executescript("""CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY, day TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS sets(session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
        position INTEGER NOT NULL, exercise_id TEXT NOT NULL, reps INTEGER NOT NULL,
        load_kg REAL NOT NULL, completed INTEGER NOT NULL, PRIMARY KEY(session_id, position));""")
    from backend.storage import migrate_sessions

    migrate_sessions(connect)
    app = FastAPI(title="A-JAX V1 API")
    from backend.security import configure_security

    configure_security(app, allowed_origins=allowed_origins)

    @app.get("/api/exercises")
    def exercises(
        muscle: str | None = None,
        q: str = "",
        equipment: str | None = None,
        level: str | None = None,
        category: str | None = None,
        involvement: Literal["all", "primary", "secondary"] = "all",
    ):
        if muscle is not None and muscle not in GROUPS:
            raise HTTPException(422, "Unknown muscle group")
        return sorted(
            [
                v
                for v in catalog.values()
                if (
                    muscle is None
                    or (involvement != "secondary" and muscle == v["primary"])
                    or (
                        involvement != "primary"
                        and muscle != v["primary"]
                        and muscle in v["secondary"]
                    )
                )
                and q.strip().casefold() in v["name"].casefold()
                and all(
                    value is None or v[key] == value
                    for key, value in [
                        ("equipment", equipment),
                        ("level", level),
                        ("category", category),
                    ]
                )
            ],
            key=lambda v: v["name"],
        )

    @app.put("/api/sessions/{session_id}")
    def save(session_id: UUID, session: Session):
        # PUT replaces the same record rather than appending duplicate workouts.
        if any(item.exercise_id not in catalog for item in session.sets):
            raise HTTPException(422, "Unknown exercise ID")
        sid = str(session_id)
        with closing(connect()) as c, c:
            c.execute(
                "INSERT INTO sessions(id,day,name,status,template_id,planned_sets) VALUES (?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET day=excluded.day,name=excluded.name,status=excluded.status,template_id=excluded.template_id,planned_sets=excluded.planned_sets",
                (
                    sid,
                    session.day.isoformat(),
                    session.name,
                    session.status,
                    str(session.template_id) if session.template_id else None,
                    session.planned_sets,
                ),
            )
            c.execute("DELETE FROM sets WHERE session_id=?", (sid,))
            c.executemany(
                "INSERT INTO sets(session_id,position,exercise_id,reps,load_kg,completed,rest_seconds,skipped,planned_reps,planned_load_kg) VALUES (?,?,?,?,?,?,?,?,?,?)",
                [
                    (
                        sid,
                        i,
                        s.exercise_id,
                        s.reps,
                        s.total_external_load_kg,
                        int(s.completed),
                        s.rest_seconds,
                        int(s.skipped),
                        s.planned_reps,
                        s.planned_load_kg,
                    )
                    for i, s in enumerate(session.sets)
                ],
            )
        return {"id": sid, "set_count": len(session.sets)}

    @app.get("/api/sessions")
    def list_sessions():
        with closing(connect()) as c:
            return [
                dict(r)
                for r in c.execute(
                    "SELECT s.*, count(t.position) AS set_count, sum(t.completed) AS completed_sets FROM sessions s LEFT JOIN sets t ON s.id=t.session_id GROUP BY s.id ORDER BY s.day DESC, s.rowid DESC"
                )
            ]

    @app.get("/api/sessions/{session_id}")
    def get_session(session_id: UUID):
        with closing(connect()) as c:
            c.execute("BEGIN")
            s = c.execute(
                "SELECT * FROM sessions WHERE id=?", (str(session_id),)
            ).fetchone()
            if s is None:
                raise HTTPException(404, "Session not found")
            rows = c.execute(
                "SELECT * FROM sets WHERE session_id=? ORDER BY position",
                (str(session_id),),
            ).fetchall()
        return {
            **dict(s),
            "sets": [
                {
                    "exercise_id": r["exercise_id"],
                    "reps": r["reps"],
                    "total_external_load_kg": r["load_kg"],
                    "completed": bool(r["completed"]),
                    "skipped": bool(r["skipped"]),
                    "rest_seconds": r["rest_seconds"],
                    "planned_reps": r["planned_reps"],
                    "planned_load_kg": r["planned_load_kg"],
                }
                for r in rows
            ],
        }

    @app.delete("/api/sessions/{session_id}")
    def delete(session_id: UUID):
        with closing(connect()) as c, c:
            if (
                c.execute(
                    "DELETE FROM sessions WHERE id=?", (str(session_id),)
                ).rowcount
                == 0
            ):
                raise HTTPException(404, "Session not found")
        return {"deleted": True}

    @app.get("/api/analytics")
    def analytics(start: date | None = None, end: date | None = None):
        if start and end and start > end:
            raise HTTPException(422, "Invalid date range")
        start_day = start.isoformat() if start else None
        end_day = end.isoformat() if end else None
        with closing(connect()) as c:
            c.execute("BEGIN")
            rows = c.execute(
                "SELECT s.id,s.day,t.exercise_id,t.reps,t.load_kg,t.planned_reps FROM sessions s JOIN sets t ON s.id=t.session_id WHERE t.completed=1 AND s.status='completed' AND (? IS NULL OR s.day>=?) AND (? IS NULL OR s.day<=?)",
                (start_day, start_day, end_day, end_day),
            ).fetchall()
            sessions = c.execute(
                "SELECT * FROM sessions WHERE status='completed' AND (? IS NULL OR day>=?) AND (? IS NULL OR day<=?)",
                (start_day, start_day, end_day, end_day),
            ).fetchall()
        from backend.analytics import summarize

        return summarize(rows, sessions, catalog, GROUPS, as_of=end)

    from backend.templates import register_templates

    register_templates(app, connect, catalog)
    from backend.personal import register_personal

    register_personal(app, connect)
    return app
