# V1 architecture

A-JAX is a single-user, local-first application. The frontend and API run on localhost. It has no cloud account, telemetry exporter, paid API, nutrition engine or program marketplace.

## Runtime boundaries

- `frontend/src/App.tsx` owns navigation, preferences and recoverable template/session drafts. Each workspace is loaded on demand. `pages/` contains Explorer, Workouts, Training, Intelligence, Dashboard, Body and Settings.
- `components/Anatomy.tsx` adapts MuscleMap 1.1.0 to the catalog's 18 muscle groups. Chest is unified; the three shoulder surfaces share a group; neck is text-only. The wrapper corrects interactive SVG accessibility semantics without modifying package files.
- `api.ts` centralizes fetch errors and shared data types. The frontend never reads legacy CSV/JSON fitness records.
- `backend/server.py` resolves the repository path and starts the application using the verified metadata catalog. `AJAX_DB_PATH` selects an alternate database for tests or a user's explicit storage choice.
- `backend/app.py` validates the catalog and session writes. `templates.py`, `personal.py`, `analytics.py`, `storage.py` and `security.py` separate planning, personal data, calculations, migrations and the local request boundary.

## Storage and writes

SQLite tables: `sessions`, ordered `sets`, `templates`, `measurements`, `preferences`. Session and set columns hold recorded values and planned snapshots. Templates and personal records use validated JSON payloads. Database schema changes are additive; pre-M6 session rows receive completed status and default metadata.

UUID-addressed PUT is a replacement operation. A retry with the same UUID updates one record. The session row and all its sets are saved in one transaction; failure rolls back both. Foreign keys cascade session deletion into sets. Read transactions keep detailed sessions, analytics and exports internally consistent. SQLite serializes concurrent writes with a five-second busy timeout; an unavailable/busy database yields an actionable 503 response. Editing is last-write-wins, intended for a single local user, not collaborative editing.

Templates are independent of session snapshots. Editing or deleting a template does not change recorded workouts. Source catalog IDs are preserved. Discovery gives primary classification precedence over secondary when both contain the selected muscle, without editing the source metadata. A SHA-256 manifest checks the 873-record metadata file at startup; intentional catalog changes require review and a manifest update. Public API tests verify the pinned reviewed metadata snapshot. Full projection equality was checked at the private export boundary.

The browser keeps the active template, session and measurement drafts plus a rest-timer deadline in local storage. Recovery is tied to the browser origin and is not a substitute for saving. Database export contains saved records only. Current-app deletion clears the current database and this origin's recovery keys; other browser origins, downloaded exports, legacy files and Git history are outside its scope.

## Analytics definitions

Only completed sets in completed sessions count. Incomplete/skipped sets and draft sessions are excluded. A primary muscle earns one direct set; each distinct secondary muscle earns one indirect set. If a source muscle occurs in both lists, primary takes precedence. Direct and indirect sets are never combined into a physiological score.

Frequency reports distinct workout IDs and calendar dates. Distribution uses ISO Monday–Sunday weeks and calendar months, within inclusive date bounds. Empty periods are omitted. Heatmaps normalize direct set counts against the largest direct count in the selected period; zero data produces zero shading.

External-load volume is the sum of repetitions multiplied by total external kilograms. Bodyweight-only work has zero external-load volume but still counts sets and reps. Progression reports daily exercise totals and maximum observed load. Records report observed maximum load, maximum reps and best set load × reps within the selected dates; no estimated one-rep max is calculated.

Plan completion compares completed planned sets with the original planned-set count in completed sessions. Additional unplanned sets do not increase the denominator. It is not scheduled-calendar adherence. The overview's weekly session target is separate. Consecutive training-day streaks are descriptive; rest days are not assessed as failures.

## Local request boundary

Host validation, an exact startup origin allowlist, rejection of cross-site mutations, JSON-only write requests and no-store responses reduce accidental browser exposure. `AJAX_ALLOWED_ORIGINS` replaces the documented development/preview/API-documentation defaults; arbitrary localhost ports are not trusted. Browser mutations require an allowed Origin when Fetch Metadata is present. Non-browser clients without those headers remain supported. See OPERATIONS.md for port configuration. They are not authentication or encryption. Do not bind to public interfaces. Anyone with access to the machine or database can access the records. Filesystem permissions and full-device protection remain the user's responsibility.

## Verification

Backend tests use temporary SQLite databases and synthetic sessions, with both controlled and real-catalog fixtures. Node tests verify mapping and filtering; geometry checks cover both models. Playwright launches a fresh temporary API database and the built frontend on ports 8877/5179. Browser tests exercise workflows, failure/retry states, keyboard selection, draft recovery, responsive layouts and axe checks. No live private records are imported for tests or screenshots.
