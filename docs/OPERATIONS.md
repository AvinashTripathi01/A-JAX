# Local operation and reproduction

Use Python 3.14 and Node 22.22 or newer within Node 22. The verified environment uses Python 3.14.8, Node 22.22.2 and npm 10.9.7. Other operating systems and Node major versions are not yet verified.

## Development

From the repository root:

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r backend/requirements.lock
npm --prefix frontend ci
.venv/bin/python -m uvicorn backend.server:app --host 127.0.0.1 --port 8765
```

In another terminal:

```sh
npm --prefix frontend run dev
```

Open `http://127.0.0.1:5174`. Use the same origin consistently: browser draft recovery is origin-specific. If a port is already used, do not stop an unrelated service. Choose free ports and configure both ends as described below.

## Exact application origins

The API accepts browser origins only from its startup allowlist. Defaults are `http://127.0.0.1:5174`, `http://localhost:5174` (development), the same hosts on `4173` (default preview), and on `8765` (API documentation). An unrelated localhost port is rejected, even when the browser considers it same-site. Scheme, host and port matter; `localhost` and `127.0.0.1` are distinct origins.

`AJAX_ALLOWED_ORIGINS` is a comma-separated list of exact local HTTP(S) origins, without spaces, paths, trailing slashes or wildcards. Setting it **replaces** the defaults. Invalid configuration fails startup. For example, to use frontend port 5180 and API port 8780:

```sh
AJAX_ALLOWED_ORIGINS=http://127.0.0.1:5180,http://127.0.0.1:8780 .venv/bin/python -m uvicorn backend.server:app --host 127.0.0.1 --port 8780
AJAX_API_URL=http://127.0.0.1:8780 npm --prefix frontend run dev -- --port 5180 --strictPort
```

Run those commands in separate terminals. `AJAX_API_URL` selects the proxy target; it does not grant browser origin access. The API documentation origin is optional when not using its interactive requests. For a custom preview port, allow that frontend origin before starting the API. Restart the API after changing the allowlist.

Managed Playwright explicitly allows only `http://127.0.0.1:5179` and uses API port 8877. Non-browser API tests and CLI clients without Origin/Fetch Metadata headers remain supported; an explicit `http://testserver` origin must be configured when a test supplies it. Requests with browser Fetch Metadata but no Origin cannot mutate records. This boundary is not authentication against local programs.

## Built frontend

```sh
npm --prefix frontend run build
npm --prefix frontend run preview -- --port 5174 --strictPort
```

Keep the API running. This is a local Vite preview, not a public deployment or hardened production server.

## Automated verification

```sh
.venv/bin/python -m pytest backend -q
npm --prefix frontend run format:check
npm --prefix frontend test
npm --prefix frontend run build
cd frontend
npx playwright install chromium
npm run test:e2e
```

Playwright launches its own API and built frontend, using a fresh temporary database on every run. Do not point `AJAX_TEST_URL` at a personal workspace; it is an advanced override for isolated test servers. Set `AJAX_PYTHON` to an alternate Python executable when the virtual environment is elsewhere. Linux CI installs browser system dependencies with `npx playwright install --with-deps chromium`. An unsupported Linux distribution may use Playwright's Ubuntu fallback browser; document the tested environment.

A restricted execution sandbox may need local socket/process permissions for FastAPI TestClient and Chromium. A stalled test under such a sandbox is not evidence of passing verification.

## Backup and restoration

JSON export in Preferences is a readable versioned export of saved application records. Automated JSON import is not implemented. For a restorable SQLite backup:

```sh
.venv/bin/python scripts/backup.py /absolute/path/ajax-backup.sqlite3
```

Use `--source /absolute/path/another.sqlite3` for a custom database. The backup helper uses SQLite's online backup API and refuses to overwrite an existing destination.

To inspect or resume a backup, stop the new app's API, make a working copy of the backup, and start with `AJAX_DB_PATH=/absolute/path/working-copy.sqlite3`. Do not overwrite a personal database or copy an active database file without accounting for its journal. Keep backups and exports private.

## Troubleshooting

- API unreachable: check that both localhost services are running and Vite targets the correct port. Use the displayed Retry control after fixing connectivity.
- Origin rejected (403): match the browser address to `AJAX_ALLOWED_ORIGINS`, restart the API, and keep Vite bound to localhost. Do not replace the allowlist with a wildcard.
- Catalog digest failure: restore the expected metadata and manifest; do not bypass validation. Review intentional data edits before updating the manifest.
- Storage unavailable/busy: check disk space, directory permissions and other processes using the database. Retrying a save with the same workout ID is safe.
- Browser draft recovery unavailable: save to the API before leaving. Private browsing, disabled storage or quota limits can prevent local recovery.
- Multiple tabs: saved edits are last-write-wins. Avoid editing the same record simultaneously.
- Deletion: the in-app action removes the current database's records and this browser origin's recovery drafts only. Legacy files, other origins and exports are unchanged.
