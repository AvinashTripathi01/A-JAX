"""Additive SQLite migrations: preserve existing V1 session rows."""

from contextlib import closing


def migrate_sessions(connect):
    additions = {
        "sessions": {
            "name": "TEXT NOT NULL DEFAULT 'Workout'",
            "status": "TEXT NOT NULL DEFAULT 'completed'",
            "template_id": "TEXT",
            "planned_sets": "INTEGER NOT NULL DEFAULT 0",
        },
        "sets": {
            "rest_seconds": "INTEGER NOT NULL DEFAULT 90",
            "skipped": "INTEGER NOT NULL DEFAULT 0",
            "planned_reps": "INTEGER",
            "planned_load_kg": "REAL",
        },
    }
    with closing(connect()) as c, c:
        for table, columns in additions.items():
            existing = {r["name"] for r in c.execute(f"PRAGMA table_info({table})")}
            for column, definition in columns.items():
                if column not in existing:
                    c.execute(f"ALTER TABLE {table} ADD COLUMN {column} {definition}")
        c.execute("PRAGMA user_version=1")
