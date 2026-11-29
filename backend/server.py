"""Run from the repository root: python -m uvicorn backend.server:app."""

import os
from pathlib import Path
from backend.app import create_app, load_verified_catalog

root = Path(__file__).resolve().parents[1]
app = create_app(
    Path(os.environ.get("AJAX_DB_PATH", root / "data" / "local" / "ajax.sqlite3")),
    load_verified_catalog(root / "data" / "catalog.metadata.json"),
    allowed_origins=os.environ["AJAX_ALLOWED_ORIGINS"].split(",")
    if "AJAX_ALLOWED_ORIGINS" in os.environ
    else None,
)
