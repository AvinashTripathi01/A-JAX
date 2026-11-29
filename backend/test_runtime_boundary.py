"""Demonstrate V1 starts and operates with every legacy source file absent."""

import os
from pathlib import Path
import shutil
import subprocess
import sys


def test_runtime_has_no_dependency_on_legacy_implementation(tmp_path):
    root = Path(__file__).resolve().parents[1]
    isolated = tmp_path / "v1-only"
    shutil.copytree(
        root / "backend",
        isolated / "backend",
        ignore=shutil.ignore_patterns("test_*.py", "__pycache__"),
    )
    (isolated / "data").mkdir()
    for name in ("catalog.metadata.json", "catalog.manifest.json"):
        shutil.copy2(root / "data" / name, isolated / "data" / name)
    env = {
        **os.environ,
        "PYTHONPATH": str(isolated),
        "AJAX_DB_PATH": str(isolated / "local.sqlite3"),
        "AJAX_ALLOWED_ORIGINS": "http://testserver",
    }
    code = """
from pathlib import Path
from uuid import uuid4
from fastapi.testclient import TestClient
import backend.server
assert Path(backend.server.__file__).resolve().is_relative_to(Path.cwd())
c=TestClient(backend.server.app)
assert len(c.get('/api/exercises').json())==873
sid=str(uuid4())
assert c.put('/api/sessions/'+sid,json={'day':'2026-01-01','sets':[{'exercise_id':'Barbell_Curl','reps':10,'total_external_load_kg':20}]}).status_code==200
assert c.get('/api/analytics').json()['external_load_volume_kg']==200
assert c.get('/api/templates').json()==[]
assert c.get('/api/measurements').json()==[]
assert c.get('/api/export').json()['data']['sessions'][0]['id']==sid
print('V1-only runtime verified without legacy files or original instruction catalog')
"""
    result = subprocess.run(
        [sys.executable, "-c", code],
        cwd=isolated,
        env=env,
        capture_output=True,
        text=True,
        timeout=30,
    )
    assert result.returncode == 0, result.stdout + result.stderr
