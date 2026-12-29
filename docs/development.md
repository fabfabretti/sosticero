# Deployment and development

This guide is for people maintaining an authorised installation of Sosticero. For daily use, see the [README](../README.md).

## Deployment

Running a separate instance requires the copyright holder's written permission; these instructions do not grant it. See [LICENSE.md](../LICENSE.md).

### Authorised standalone installations

The repository includes a Podman configuration, a Docker image build and a Windows packaging workflow. These are deployment options for authorised installations, not development-test environments. Review account initialization, persistent storage and HTTPS configuration before use.

The Windows workflow builds a `Sosticero_<date>.exe` artifact. It stores data beside the executable, so use a writable personal folder outside `Program Files`. Closing its console stops the service. The launcher prefers port 8000 and chooses another localhost port if needed.

For native builds, use Python 3.12+, Node.js 24 and the declared dependencies. Build the frontend with `npm --prefix frontend ci` followed by `npm --prefix frontend run build`. The backend starts through Uvicorn factory mode (`backend.main:create_app --factory`) and requires an explicit `DATABASE_PATH`.

New authorised production installations must initialize an administrator before startup. With backend dependencies installed, the account CLI prompts for the password without putting it in command arguments:

```sh
.venv/bin/python -m backend.auth --database /path/to/auth.sqlite bootstrap admin --name Amministratore
```

For the Windows executable, use its `--accounts` entry point. Existing installations retain their accounts. Remote access requires the correct trusted HTTPS `APP_ORIGIN`; do not expose a plain HTTP login publicly.

## Data, imports and backups

The operational database is `supplenze.sqlite`; identities and sessions are stored separately in `auth.sqlite`. Containers use `/data`, mounted from an installation-owned directory. The Windows executable uses a `data` directory beside itself.

Timetable imports accept a JSON object with `docenti` and `orario`. A minimal fictional example:

```json
{
  "docenti": [
    {"id": "teacher-1", "nome_originale": "Docente Esempio", "ruolo": "curricolare", "classe_concorso": "A026"}
  ],
  "orario": [
    {"docente": "teacher-1", "giorno": "lun", "ora": 1, "classi": ["1A"], "sede": "centrale", "aula": "101"}
  ]
}
```

Days are `lun`, `mar`, `mer`, `gio`, `ven`; periods are 1–7. Campuses are `centrale` or `succursale`; omit an unknown campus. Teacher IDs are unique and stable, and each teacher/day/period combination occurs once. List multiple classes in the same entry where necessary. Teaching timetable import uses JSON; the separate reception importer accepts XLSX.

Portable school-data archives and database snapshots preserve operational records, including attachments. They do **not** replace a protected backup of accounts, integration credentials and the complete installation. Restoring school data preserves installed accounts and invalidates sessions. Restores and global imports require review and can replace current records; do not treat them as merge operations.

Automatic startup backups are enabled by default until an administrator saves a schedule. See [backup management](backup-management.md) for storage, scheduling and recovery. Never copy a live SQLite file directly: use SQLite's online backup API, or a coordinated stopped-installation procedure. Never transfer development data back into production.

| Environment variable | Purpose |
| --- | --- |
| `DATABASE_PATH` | Required explicit operational database path; container image sets `/data/supplenze.sqlite` |
| `AUTH_DATABASE_PATH` | Identity store; defaults to `auth.sqlite` beside the operational database |
| `APP_ENV` | `production` for authorised operational installations; isolated tests use `testing` |
| `APP_ORIGIN` | Trusted HTTPS origin for remote deployments |
| `BACKUP_DIR` | Defaults to `backups/` beside the operational database |
| `DEPLOYMENT_BACKUP_DIR` | Optional read-only deployment snapshot directory for usage reporting |
| `BACKUP_EXPECTED_DEVICE` | Expected filesystem device (`major:minor`) for backup mounts |
| `BACKUP_ON_STARTUP` | Defaults to `true` |
| `BACKUP_RETENTION_DAYS` | Defaults to `7` |
| `BACKUP_RETENTION_COUNT` | Defaults to `10` |
| `TIMETABLE_PATH` | Optional JSON seed for a new database |
| `STATIC_PATH` | Built frontend directory; defaults to `frontend/dist` |

## Development and verification

React, TypeScript and Vite provide the frontend; FastAPI and SQLite provide the backend. Read [AGENTS.md](../AGENTS.md) before working on deployment or data. API details are in [docs/api.md](api.md); planning artifacts and behavior specifications are under [openspec/](../openspec/).

For interface changes, follow the [design system](design-system.md) and reuse its shared tokens and components.

After installing backend and frontend dependencies, run regression tests against a temporary database:

```sh
.venv/bin/pip install httpx==0.28.1
APP_ENV=testing DATABASE_PATH="$(mktemp -d)/tests.sqlite" BACKUP_ON_STARTUP=false \
  .venv/bin/python -m unittest discover -s backend/tests
npm --prefix frontend test
```

For local container and browser checks, use only the standalone testing Compose file:

```sh
export TEST_DATA_DIR=$(mktemp -d /tmp/sosticero-test-XXXXXX)
mkdir "$TEST_DATA_DIR/backups" "$TEST_DATA_DIR/deployments"
export TEST_PROJECT="sosticero-test-$(basename "$TEST_DATA_DIR" | tr '[:upper:]' '[:lower:]')"
LOCAL_UID=$(id -u) LOCAL_GID=$(id -g) podman compose -p "$TEST_PROJECT" -f compose.testing.yaml up -d --build --force-recreate
podman compose -p "$TEST_PROJECT" -f compose.testing.yaml port app 8000
```

Inspect that project's container mount to confirm `/data` uses `$TEST_DATA_DIR`. Before changing data, verify `/api/environment` returns `{"testing":true}` and the UI shows the red **TESTING** ribbon. Use the allocated localhost port, never operational port 8000. Testing mode refuses operational data marked `.sosticero-production`; never remove that marker to bypass protection.

Stop only your own project after verification:

```sh
podman compose -p "$TEST_PROJECT" -f compose.testing.yaml down
```

Do not combine testing Compose with `compose.yaml`, create an automatic override, or leave a test database as the default deployment.
