"""Ordered workout plans, stored independently from completed workout snapshots."""

from contextlib import closing
import json
from uuid import UUID
from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


class PlannedSet(BaseModel):
    model_config = ConfigDict(extra="forbid")
    reps: int = Field(default=10, ge=1, le=1000, strict=True)
    total_external_load_kg: float = Field(
        default=0, ge=0, le=2000, allow_inf_nan=False, strict=True
    )
    rest_seconds: int = Field(default=90, ge=0, le=3600, strict=True)


class PlannedExercise(BaseModel):
    model_config = ConfigDict(extra="forbid")
    exercise_id: str
    sets: list[PlannedSet] = Field(min_length=1, max_length=50)


class Template(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(min_length=1, max_length=100)
    exercises: list[PlannedExercise] = Field(min_length=1, max_length=100)

    @field_validator("name")
    @classmethod
    def name_not_blank(cls, value):
        if not value.strip():
            raise ValueError("Name is required")
        return value.strip()

    @model_validator(mode="after")
    def bounded_plan(self):
        if len({e.exercise_id for e in self.exercises}) != len(self.exercises):
            raise ValueError("Combine repeated exercises into one entry")
        if sum(len(e.sets) for e in self.exercises) > 500:
            raise ValueError("Maximum 500 planned sets")
        return self


def register_templates(app, connect, catalog):
    with closing(connect()) as c, c:
        c.execute(
            "CREATE TABLE IF NOT EXISTS templates(id TEXT PRIMARY KEY, payload TEXT NOT NULL)"
        )

    @app.get("/api/templates")
    def list_templates():
        with closing(connect()) as c:
            return [
                {"id": r["id"], **json.loads(r["payload"])}
                for r in c.execute("SELECT * FROM templates ORDER BY rowid DESC")
            ]

    @app.put("/api/templates/{template_id}")
    def save_template(template_id: UUID, template: Template):
        if any(e.exercise_id not in catalog for e in template.exercises):
            raise HTTPException(422, "Unknown exercise ID")
        with closing(connect()) as c, c:
            c.execute(
                "INSERT INTO templates VALUES (?,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload",
                (str(template_id), template.model_dump_json()),
            )
        return {"id": str(template_id), **template.model_dump()}

    @app.delete("/api/templates/{template_id}")
    def delete_template(template_id: UUID):
        with closing(connect()) as c, c:
            if not c.execute(
                "DELETE FROM templates WHERE id=?", (str(template_id),)
            ).rowcount:
                raise HTTPException(404, "Template not found")
        return {"deleted": True}
