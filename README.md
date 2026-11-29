# A-JAX

[![V1 verification](https://github.com/AvinashTripathi01/A-JAX/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/AvinashTripathi01/A-JAX/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

A local-first training workspace for anatomy-led exercise discovery, reusable workout planning, set-by-set logging and descriptive training analytics.

![Muscle Explorer](docs/screenshots/explorer-desktop.png)

## Features

- Interactive male/female anatomy and a searchable 873-exercise metadata catalog.
- Persistent workout templates, individual set logging, rest timers and editable history.
- Direct and indirect sets, training frequency, exercise progression and external-load volume.
- Overview, body tracking, preferences, JSON export and SQLite backup.
- Responsive layouts, keyboard interactions and recoverable drafts.

React, TypeScript, Vite and MuscleMap power the frontend; FastAPI and SQLite power the backend. No account or paid API is required.

## Run locally

Use Python 3.14 and Node 22 (22.22 or newer within Node 22). From the repository root:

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

Open http://127.0.0.1:5174. Keep both services local. Data is stored in `data/local/ajax.sqlite3` by default; save drafts to persist them in SQLite. See [operations](docs/OPERATIONS.md) for configuration and backup.

## Verify

```sh
.venv/bin/python -m pytest backend -q
npm --prefix frontend run format:check
npm --prefix frontend test
npm --prefix frontend run build
(cd frontend && npx playwright install chromium)
AJAX_PYTHON="$PWD/.venv/bin/python" npm --prefix frontend run test:e2e
```

Browser checks launch an isolated API and built frontend using synthetic records. The included CI workflow repeats verification and dependency audits. The first public run passed all 98 automated tests (68 backend, 17 JavaScript, 13 browser), both anatomy geometry checks, formatting, build and dependency audits. [Verification run](https://github.com/AvinashTripathi01/A-JAX/actions/runs/46270639268). See [verification status](docs/DEVELOPMENT_STATUS.md) for the distinction between source-checkpoint and clean-export evidence.

## Screenshots

| Workspace | Preview |
| --- | --- |
| Overview | [Dashboard](docs/screenshots/overview.png) |
| Muscle Intelligence | [Training analytics](docs/screenshots/intelligence.png) |
| Distribution | [Monthly distribution](docs/screenshots/monthly-distribution.png) |
| Progression | [Exercise progression](docs/screenshots/progression.png) |
| History | [Training history](docs/screenshots/history.png) |
| Body | [Body trends](docs/screenshots/body-trends.png) |
| Mobile | [Explorer](docs/screenshots/explorer-mobile.png), [builder](docs/screenshots/workout-mobile.png), [execution](docs/screenshots/execution-mobile.png) |

These are browser captures using synthetic workout/measurement fixtures, not personal training records.

## Boundaries and documentation

Analytics describe recorded training, not measured muscle activation, physiological recovery or muscle growth. V1 is a local single-user workspace, not an authenticated public service. Programs, challenges and nutrition are outside V1 scope. No exercise instructions or photographs are supplied.

- [Architecture](docs/ARCHITECTURE.md)
- [Operations and backup](docs/OPERATIONS.md)
- [Data provenance](docs/DATA_PROVENANCE.md)
- [Release assessment](docs/RELEASE_ASSESSMENT.md)
- [Verification status](docs/DEVELOPMENT_STATUS.md)

## Licensing

A-JAX’s project-owned code is released under the [MIT License](LICENSE). Third-party packages, artwork, fonts and dataset metadata retain their respective terms; see [data provenance](docs/DATA_PROVENANCE.md) and [bundled notices](frontend/public/third-party-notices.txt).
