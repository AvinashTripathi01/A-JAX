from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4
from fastapi.testclient import TestClient
from backend.app import create_app
from backend.security import DEFAULT_APPLICATION_ORIGINS
import pytest


def test_local_origin_and_content_boundary(tmp_path):
    c = TestClient(create_app(tmp_path / "db"))
    sid = str(uuid4())
    payload = {
        "day": "2026-01-01",
        "sets": [{"exercise_id": "bench", "reps": 10, "total_external_load_kg": 0}],
    }
    assert (
        c.put(
            "/api/sessions/" + sid,
            json=payload,
            headers={"Origin": "https://attacker.example"},
        ).status_code
        == 403
    )
    assert (
        c.put(
            "/api/sessions/" + sid,
            json=payload,
            headers={"Sec-Fetch-Site": "cross-site"},
        ).status_code
        == 403
    )
    assert c.get("/api/export", headers={"Host": "attacker.example"}).status_code == 400
    assert (
        c.put(
            "/api/sessions/" + sid, content="{}", headers={"Content-Type": "text/plain"}
        ).status_code
        == 415
    )
    assert c.get("/api/sessions").json() == []
    assert (
        c.put(
            "/api/sessions/" + sid,
            json=payload,
            headers={"Origin": "http://127.0.0.1:5174"},
        ).status_code
        == 200
    )
    assert c.get("/api/export").headers["cache-control"] == "no-store"


def test_concurrent_identical_retries_do_not_duplicate(tmp_path):
    app = create_app(tmp_path / "db")
    sid = str(uuid4())
    payload = {
        "day": "2026-01-01",
        "sets": [{"exercise_id": "bench", "reps": 10, "total_external_load_kg": 40}]
        * 3,
    }

    def save(_):
        with TestClient(app) as c:
            return c.put("/api/sessions/" + sid, json=payload).status_code

    with ThreadPoolExecutor(max_workers=4) as pool:
        assert list(pool.map(save, range(8))) == [200] * 8
    c = TestClient(app)
    assert (
        len(c.get("/api/sessions").json()) == 1
        and c.get("/api/analytics").json()["completed_sets"] == 3
    )


def test_storage_error_is_actionable(tmp_path):
    db = tmp_path / "db"
    app = create_app(db)
    c = TestClient(app)
    # A lock held by this isolated test represents a busy disk; no production data involved.
    import sqlite3

    with sqlite3.connect(db) as lock:
        lock.execute("BEGIN EXCLUSIVE")
        response = c.put("/api/preferences", json={})
        assert response.status_code == 503 and "storage" in response.json()["detail"]
        lock.rollback()


def test_malformed_origin_is_rejected(tmp_path):
    c = TestClient(create_app(tmp_path / "origin.db"))
    assert (
        c.get("/api/export", headers={"Origin": "http://[invalid"}).status_code == 403
    )


@pytest.mark.parametrize("origin", DEFAULT_APPLICATION_ORIGINS)
def test_explicit_default_application_origins(tmp_path, origin):
    c = TestClient(create_app(tmp_path / "origin.db"))
    assert (
        c.put(
            "/api/preferences",
            json={},
            headers={"Origin": origin, "Sec-Fetch-Site": "same-origin"},
        ).status_code
        == 200
    )


@pytest.mark.parametrize(
    "origin",
    [
        "http://127.0.0.1:9999",
        "http://localhost:9999",
        "http://[::1]:9999",
        "http://localhost",
        "https://127.0.0.1:5174",
        "http://testserver",
        "null",
        "http://127.0.0.1:5174/path",
        "http://user@127.0.0.1:5174",
        "http://127.0.0.1:5174?x=1",
        "http://127.0.0.1:5174#fragment",
    ],
)
def test_unconfigured_origins_cannot_mutate(tmp_path, origin):
    c = TestClient(create_app(tmp_path / "origin.db"))
    headers = {"Origin": origin, "Sec-Fetch-Site": "same-site"}
    assert (
        c.put(
            "/api/preferences", json={"display_name": "Not allowed"}, headers=headers
        ).status_code
        == 403
    )
    assert (
        c.request(
            "DELETE",
            "/api/data",
            json={"confirmation": "DELETE MY A-JAX DATA"},
            headers=headers,
        ).status_code
        == 403
    )
    assert c.get("/api/preferences").json()["display_name"] == ""


def test_custom_origins_replace_defaults_and_keep_api_tests_working(tmp_path):
    c = TestClient(
        create_app(
            tmp_path / "origin.db",
            allowed_origins=["http://127.0.0.1:5179", "http://testserver"],
        )
    )
    for origin in ["http://127.0.0.1:5179", "http://testserver"]:
        assert (
            c.put("/api/preferences", json={}, headers={"Origin": origin}).status_code
            == 200
        )
    assert (
        c.put(
            "/api/preferences", json={}, headers={"Origin": "http://127.0.0.1:5174"}
        ).status_code
        == 403
    )
    assert (
        c.put("/api/preferences", json={}).status_code == 200
    )  # Non-browser TestClient/CLI.
    assert (
        c.put(
            "/api/preferences", json={}, headers={"Sec-Fetch-Site": "same-origin"}
        ).status_code
        == 403
    )
    assert (
        c.put(
            "/api/preferences",
            json={},
            headers=[
                ("Origin", "http://testserver"),
                ("Origin", "http://127.0.0.1:9999"),
            ],
        ).status_code
        == 403
    )


@pytest.mark.parametrize(
    "configured",
    [
        ["*"],
        ["http://localhost:5174/path"],
        ["https://example.com"],
        [""],
        ["http://localhost:99999"],
    ],
)
def test_invalid_origin_configuration_fails_closed(tmp_path, configured):
    with pytest.raises(ValueError):
        create_app(tmp_path / "origin.db", allowed_origins=configured)
