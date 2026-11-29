"""Body records, preferences and explicit user-controlled local data portability."""

from contextlib import closing
from datetime import date, datetime, timezone
from typing import Literal
from uuid import UUID
import json
from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, Field, model_validator


class Measurement(BaseModel):
    model_config = ConfigDict(extra="forbid")
    day: date
    weight_kg: float | None = Field(
        default=None, gt=0, le=500, allow_inf_nan=False, strict=True
    )
    waist_cm: float | None = Field(
        default=None, gt=0, le=300, allow_inf_nan=False, strict=True
    )
    chest_cm: float | None = Field(
        default=None, gt=0, le=300, allow_inf_nan=False, strict=True
    )
    hips_cm: float | None = Field(
        default=None, gt=0, le=300, allow_inf_nan=False, strict=True
    )
    arm_cm: float | None = Field(
        default=None, gt=0, le=150, allow_inf_nan=False, strict=True
    )
    thigh_cm: float | None = Field(
        default=None, gt=0, le=200, allow_inf_nan=False, strict=True
    )

    @model_validator(mode="after")
    def not_empty(self):
        if all(v is None for k, v in self.model_dump().items() if k != "day"):
            raise ValueError("Enter at least one measurement")
        return self


class Preferences(BaseModel):
    model_config = ConfigDict(extra="forbid")
    display_name: str = Field(default="", max_length=60)
    default_rest_seconds: int = Field(default=90, ge=0, le=3600, strict=True)
    weekly_session_goal: int = Field(default=3, ge=1, le=14, strict=True)
    anatomy_model: Literal["MALE", "FEMALE"] = "MALE"
    reduced_motion: bool = Field(default=False, strict=True)


class DeleteConfirmation(BaseModel):
    model_config = ConfigDict(extra="forbid")
    confirmation: Literal["DELETE MY A-JAX DATA"]


def register_personal(app, connect):
    with closing(connect()) as c, c:
        c.execute(
            "CREATE TABLE IF NOT EXISTS measurements(id TEXT PRIMARY KEY,payload TEXT NOT NULL)"
        )
        c.execute(
            "CREATE TABLE IF NOT EXISTS preferences(id INTEGER PRIMARY KEY CHECK(id=1),payload TEXT NOT NULL)"
        )

    @app.get("/api/measurements")
    def measurements():
        with closing(connect()) as c:
            rows = [
                {"id": r["id"], **json.loads(r["payload"])}
                for r in c.execute("SELECT * FROM measurements")
            ]
        return sorted(rows, key=lambda r: (r["day"], r["id"]), reverse=True)

    @app.put("/api/measurements/{measurement_id}")
    def save_measurement(measurement_id: UUID, value: Measurement):
        with closing(connect()) as c, c:
            c.execute(
                "INSERT INTO measurements VALUES (?,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload",
                (str(measurement_id), value.model_dump_json()),
            )
        return {"id": str(measurement_id), **value.model_dump()}

    @app.delete("/api/measurements/{measurement_id}")
    def delete_measurement(measurement_id: UUID):
        with closing(connect()) as c, c:
            if not c.execute(
                "DELETE FROM measurements WHERE id=?", (str(measurement_id),)
            ).rowcount:
                raise HTTPException(404, "Measurement not found")
        return {"deleted": True}

    @app.get("/api/preferences")
    def preferences():
        with closing(connect()) as c:
            r = c.execute("SELECT payload FROM preferences WHERE id=1").fetchone()
        return json.loads(r["payload"]) if r else Preferences().model_dump()

    @app.put("/api/preferences")
    def save_preferences(value: Preferences):
        with closing(connect()) as c, c:
            c.execute(
                "INSERT INTO preferences VALUES (1,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload",
                (value.model_dump_json(),),
            )
        return value.model_dump()

    @app.get("/api/export")
    def export():
        # One read transaction keeps related rows in a consistent snapshot.
        with closing(connect()) as c:
            c.execute("BEGIN")
            rows = {
                t: [dict(r) for r in c.execute("SELECT * FROM " + t)]
                for t in (
                    "sessions",
                    "sets",
                    "templates",
                    "measurements",
                    "preferences",
                )
            }
            c.rollback()
        for table in ("templates", "measurements", "preferences"):
            rows[table] = [
                {"id": r["id"], **json.loads(r["payload"])} for r in rows[table]
            ]
        return {
            "schema_version": 1,
            "exported_at": datetime.now(timezone.utc).isoformat(),
            "data": rows,
        }

    @app.delete("/api/data")
    def delete_data(confirmation: DeleteConfirmation):
        with closing(connect()) as c, c:
            for table in (
                "sets",
                "sessions",
                "templates",
                "measurements",
                "preferences",
            ):
                c.execute("DELETE FROM " + table)
        return {
            "deleted": True,
            "scope": "Current A-JAX database only; legacy files and exports are unchanged",
        }
