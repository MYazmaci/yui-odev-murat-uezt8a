# YUI DataFlow

[English](README.md) | [Türkçe](README.tr.md)

**High-volume customer CSV import and processing system**

YUI DataFlow is a full-stack technical assessment implementation that accepts customer CSV files, processes records asynchronously, validates and normalizes customer data, detects duplicate identifiers, and provides progress tracking and error reports through a REST API and a Turkish-language React dashboard.

The system supports up to **1,000,000 data records per import** and **512 MiB per CSV file**. Its disk-backed upload, streaming parser and transactional batch processing design avoids buffering an entire input file in application memory.

> Local assessment and demonstration software. Use synthetic data only. Authentication, authorization and production operational controls are not implemented; do not expose this application to untrusted users as-is.

## Contents

- [Quick start — Docker release](#quick-start--docker-release)
- [Features](#features)
- [Architecture](#architecture)
- [Technology stack](#technology-stack)
- [Local development](#local-development)
- [Try an import](#try-an-import)
- [REST API](#rest-api)
- [Testing](#testing)
- [Performance](#performance)
- [Security and limitations](#security-and-limitations)
- [Repository guide](#repository-guide)

## Quick start — Docker release

### One-command launch (recommended for reviewers)

Install Node.js 24+ and Docker Desktop/Engine with Compose v2 (2.29.7 or later), then ensure Docker is running. From the repository root:

```bash
npm install
npm start
```

The launcher validates Docker/Compose, builds and starts the release services, waits for health checks (including automatic migrations), checks live HTTP readiness, statistics, dashboard assets and both Swagger documents when enabled, then opens Chrome if available or the default browser. It exits after startup; the containers continue in the background. A failed check prevents automatic browser launch. First builds require internet access and may take longer than subsequent starts.

- `npm start -- --no-open`: run without opening a browser.
- `npm stop`: stop release containers without deleting data volumes.
- `npm run logs`: follow release logs (Ctrl+C stops log following only).

The startup checks are smoke checks, not a replacement for the full test suite. The direct Docker command below remains supported without host npm.

### Alternative: direct Docker Compose (no host npm required)

The release setup runs the complete application in four containers: Nginx serving the compiled React dashboard, the NestJS API and background worker, PostgreSQL 16, and Redis 7. No host Node.js or npm installation is required for this path.

### Prerequisites

- Docker Engine or Docker Desktop with Docker Compose v2 (the verified release environment used Docker Compose 2.29.7).
- Internet access for the initial image pulls and dependency installation.
- Available disk space, memory and local TCP port 8080.
- An authorized local checkout of this repository.

From the repository root, run:

```bash
docker compose -f docker-compose.release.yml up -d --build --wait
```

This builds both application images, starts PostgreSQL and Redis, applies TypeORM migrations automatically, and starts the backend and frontend in dependency order. Compose waits for container health checks to succeed. The development Compose file remains independent of the release configuration.

| Resource | Address |
| --- | --- |
| Dashboard | http://localhost:8080 |
| Frontend health | http://localhost:8080/healthz |
| API base | http://localhost:8080/api |
| Backend liveness | http://localhost:8080/api/health |
| Infrastructure readiness | http://localhost:8080/api/health/ready |
| Import statistics | http://localhost:8080/api/imports/statistics |
| Documentation & diagrams | http://localhost:8080/documentation |
| Swagger — English | http://localhost:8080/api/docs/en/ |
| Swagger — Turkish | http://localhost:8080/api/docs/tr/ |

Only Nginx is published to the host, bound to `127.0.0.1:8080`. The backend, PostgreSQL and Redis communicate over the Compose network; their service ports are not published by the release file. Nginx serves the React build, supports client-side routing, and removes the `/api/` prefix when forwarding requests to NestJS. Upload request buffering and response buffering are disabled on the API proxy. The proxy allows a 520 MiB request body to accommodate the application's 512 MiB CSV limit plus multipart overhead.

The backend runs as the non-root `node` user (UID 1000) with `NODE_ENV=production` and `no-new-privileges`. Swagger is disabled by default in production bootstrap, but the local release Compose file explicitly enables it by default. Set `YUI_RELEASE_SWAGGER_ENABLED=false` before recreating the backend to disable it. The checked-in [English](docs/openapi.json) and [Turkish](docs/openapi.tr.json) OpenAPI snapshots are v1.0.2; the running application exposes both contracts. The Nginx image uses its standard runtime configuration.

The Compose file includes a local-only database password default for demonstration. To override it on a new release database, set `YUI_RELEASE_DB_PASSWORD` in the shell or local `.env` before startup. Do not commit real secrets. Changing the variable alone does not rotate credentials in an already initialized PostgreSQL volume.

### Check the deployment

```bash
docker compose -f docker-compose.release.yml ps
curl -fsS http://localhost:8080/healthz
curl -fsS http://localhost:8080/api/health
curl -fsS http://localhost:8080/api/health/ready
curl -fsS http://localhost:8080/api/imports/statistics
```

All four containers should be healthy. On a fresh release database, all import counters should be zero. If startup fails, inspect the service logs:

```bash
docker compose -f docker-compose.release.yml logs --tail=100 backend
docker compose -f docker-compose.release.yml logs --tail=100 frontend
```

### Run a sample import

Open the dashboard and upload `samples/customers-10000.csv` using **Yeni Aktarım**. Alternatively, run the following once:

```bash
curl -fsS -F 'file=@samples/customers-10000.csv' \
  http://localhost:8080/api/imports/upload
```

Use the returned job UUID to inspect its progress, summary and rejection report. For the full API examples below, substitute `http://localhost:8080/api` for the direct development backend base URL `http://localhost:3000`.

On an empty release database, the first sample import is expected to complete with 10,000 successful rows and no rejections. Uploading the identical sample again is expected to report 10,000 duplicates without increasing the customer count. Wait for each import to reach a terminal state before checking the final statistics. These are expected outcomes, not additional benchmark measurements.

```bash
curl -fsS http://localhost:8080/api/imports/statistics
docker compose -f docker-compose.release.yml exec -T postgres \
  psql -U yui_user -d yui_dataflow -c \
  'SELECT COUNT(*) AS total_customers, COUNT(DISTINCT customer_id) AS unique_customer_ids, COUNT(DISTINCT national_id) AS unique_national_ids FROM customers;'
```

### Stop, restart and retain data

```bash
docker compose -f docker-compose.release.yml stop
# Resume existing containers without rebuilding:
docker compose -f docker-compose.release.yml up -d --no-build --wait
```

The release stack has three project-scoped named volumes (`postgres_data`, `redis_data`, `uploads_data`) for database records, Redis AOF persistence and uploaded CSV files. The default project name is `yui-dataflow-release`. These volumes are separate from the development and benchmark environments. `docker compose -f docker-compose.release.yml down` removes release containers and their network, but retains named volumes by default. Do not add `-v` unless you intentionally want to delete all release data.

### Release verification

On December 5, 2026, the release was verified on a MacBook Air M1 with 8 GB RAM: both application images built successfully, and a fresh release startup created all three named volumes, applied the initial migration and reached healthy status for all four services. The Nginx-proxied liveness, readiness and statistics endpoints responded successfully; PostgreSQL contained the four expected tables and initially zero customers/import jobs. The backend's non-root user and writable upload volume were checked inside the running container. A subsequent Compose build/start completed successfully using cached build layers and again reached four healthy services.

The initially observed image sizes were 551 MB for the backend and 101 MB for the frontend, as reported by `docker images` on the test host. These are local image size observations, not transfer sizes or deployment resource requirements. The automated test counts and performance measurements are documented separately below; this Docker verification does not constitute an additional full automated regression, clean-cache rebuild, or security audit.

## Features

- Multipart CSV uploads with filename, file-size and header checks.
- Background execution using Redis and BullMQ; persisted job status and progress counters.
- Incremental UTF-8 validation, CSV parsing and customer field validation.
- National ID format and checksum validation; email, phone and date validation.
- Database-enforced uniqueness of Customer ID and National ID, including concurrent imports.
- Bulk insertion, bounded batches of up to 500 rows, transactional error recording and counter updates.
- Import history, paginated error records, error-category filtering and streaming CSV error downloads.
- Global statistics calculated from import job counters rather than customer-table scans.
- React dashboard with CSV drag-and-drop, progress monitoring, summary charts, light/dark themes and service health views.
- OpenAPI documentation and automated backend, frontend, database and runtime tests.

## Architecture

See the expanded [system flowcharts](docs/ARCHITECTURE.md) and [database model](docs/DATABASE.md).

```mermaid
flowchart TD
    UI[React dashboard] -->|REST / multipart| API[NestJS API]
    API -->|Store CSV| FS[Local file storage]
    API -->|Persist pending job| DB[(PostgreSQL)]
    D[Import dispatcher] -->|Read persisted jobs| DB
    D -->|Schedule job| Q[(Redis / BullMQ)]
    Q --> W[Import worker]
    W --> R[Streaming CSV reader]
    FS --> R
    R --> V[Validation and normalization]
    V --> B[Transactional batch processor]
    B --> DB
    API --> S[Reporting services]
    S --> DB
```

The API, dispatcher and worker are logical components of the current backend runtime, not separate microservices. The API returns HTTP 201 once a valid upload has been accepted and its pending import job persisted. Background processing determines the final result. Worker concurrency is configured as two.

Each batch commits customer inserts, rejection records and progress updates together. Database unique constraints and PostgreSQL conflict handling protect against duplicate identifiers even when different jobs execute concurrently. Previously committed batches can remain if a later batch fails; the system provides batch-level rather than file-level atomicity.

Import state transitions:

```mermaid
stateDiagram-v2
    [*] --> Pending
    Pending --> Processing
    Pending --> Failed
    Processing --> Completed
    Processing --> PartiallyCompleted
    Processing --> Failed
    Completed --> [*]
    PartiallyCompleted --> [*]
    Failed --> [*]
```

The total record count may be unknown until the reader reaches end of file. The dashboard shows indeterminate progress instead of inventing a percentage. The invariant for committed processing counters is:

```text
processedRows = successRows + errorRows + duplicateRows
```

See [Architecture](docs/ARCHITECTURE.md) and [Database design](docs/DATABASE.md) for implementation details and trade-offs.

## Technology stack

| Layer | Technologies |
| --- | --- |
| Backend | Node.js, NestJS, TypeScript, Zod, Node.js Streams |
| Persistence | PostgreSQL 16, TypeORM, explicit migrations |
| Background processing | Redis 7, BullMQ |
| Frontend | React, TypeScript, Redux Toolkit, RTK Query, React Router, Vite |
| UI | Sass / SCSS Modules, Lucide React, custom components |
| API documentation | Swagger / OpenAPI |
| Tests | Jest, Supertest, Vitest, React Testing Library, SQL integrity checks |
| Development and release infrastructure | Docker Compose, multi-stage Dockerfiles, Nginx, npm workspaces, Git |

## Local development

### Prerequisites

- Node.js 24 (the development and benchmark environment used Node.js 24).
- npm with workspace support.
- Docker Engine or Docker Desktop with Docker Compose v2.
- Available local ports 3000, 5173, 5432 and 6379.

Commands below are run from the repository root. The development Compose configuration starts PostgreSQL and Redis; the application processes are started separately. For the fully containerized assessment setup, use the [Docker release quick start](#quick-start--docker-release) instead.

### 1. Install dependencies and configure the environment

```bash
npm ci
cp .env.example .env
```

Copy `.env.example` only when creating a new local environment; do not overwrite an existing configuration. Review `.env` and ensure the application credentials match the Compose database settings. The example credentials are local demonstration values, not production secrets.

### 2. Start PostgreSQL and Redis

```bash
docker compose up -d --wait
docker compose ps
```

### 3. Apply database migrations

```bash
npm run db:migrate
```

Schema changes are managed through migrations, not automatic TypeORM synchronization.

### 4. Start the application

Terminal A:

```bash
npm run dev:backend
```

Terminal B:

```bash
npm run dev:frontend
```

| Resource | Address |
| --- | --- |
| React dashboard | http://localhost:5173 |
| REST API | http://localhost:3000 |
| Liveness | http://localhost:3000/health |
| Readiness | http://localhost:3000/health/ready |
| Swagger UI (development) | http://localhost:3000/docs/ |
| Swagger English | http://localhost:3000/docs/en/ |
| Swagger Turkish | http://localhost:3000/docs/tr/ |
| OpenAPI JSON | http://localhost:3000/docs/openapi.json |
| OpenAPI YAML | http://localhost:3000/docs/openapi.yaml |

Vite proxies frontend requests under `/api` to the backend, stripping the prefix. Direct backend requests do not use `/api`.

Verify infrastructure readiness:

```bash
curl -fsS http://localhost:3000/health/ready
```

### 5. Build and stop

```bash
npm run build
```

Stop the application terminals with Ctrl+C, then stop the local infrastructure:

```bash
docker compose stop
```

Stopping containers preserves their volumes. Removing volumes deletes persisted data; do not do that against an environment containing data you need.

## Try an import

The repository includes [a synthetic 10,000-record sample](samples/customers-10000.csv) with eight required columns and one header row. National ID values are algorithmically generated checksum-valid examples, not verified identities or sourced customer records.

Open the dashboard and select **Yeni Aktarım**, choose the sample CSV, then click **Aktarımı Başlat**. The detail page tracks the job until it reaches a terminal state. Inspect the summary and rejected records after processing completes.

Alternatively, upload using the direct development REST API. In the Docker release, replace `http://localhost:3000` with `http://localhost:8080/api` throughout these examples:

```bash
curl -fsS -F 'file=@samples/customers-10000.csv' \
  http://localhost:3000/imports/upload
```

Copy the returned job UUID into the variable below:

```bash
ID='REPLACE_WITH_RETURNED_JOB_UUID'
curl -fsS "http://localhost:3000/imports/$ID"
curl -fsS "http://localhost:3000/imports/$ID/summary"
curl -fsS "http://localhost:3000/imports/$ID/errors?page=1&limit=20"
curl -fsS "http://localhost:3000/imports/$ID/errors/export" -o import-errors.csv
```

Repeat the details request at a reasonable interval while processing is active. A successful upload is not a successful import. Existing identifiers (including those created by previous sample uploads or development fixtures) can cause duplicates. Re-uploading the same sample demonstrates duplicate detection without inserting those customers twice.

### CSV contract

Send one `.csv` file using the multipart field `file`. Required headers must be in this order:

```csv
Customer ID,First Name,Last Name,National ID,Email,Phone,Birth Date,Created Date
```

The upload checks file size and headers; background processing checks individual records and enforces the row-count limit. Malformed input can fail the import after earlier batches have been committed. See [API documentation](docs/API.md) for details.

## REST API

Paths below are relative to the backend base URL: `http://localhost:3000` for local development or `http://localhost:8080/api` for the Docker release.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/` | Welcome message |
| GET | `/health` | Application liveness |
| GET | `/health/ready` | PostgreSQL and Redis readiness |
| POST | `/imports/upload` | Accept CSV and create job |
| GET | `/imports` | Paginated import history |
| GET | `/imports/statistics` | Global import counters |
| GET | `/imports/{id}` | Import details and progress |
| GET | `/imports/{id}/summary` | Summary and result rates |
| GET | `/imports/{id}/errors` | Paginated rejected records |
| GET | `/imports/{id}/errors/export` | Stream a CSV error report |

Import IDs are UUID v4. List endpoints default to page 1 and limit 20, with a maximum limit of 100. Error filters accept `validation` or `duplicate`. Liveness is distinct from readiness; the latter returns HTTP 503 when a required dependency is unavailable.

Swagger documents ten operations and fourteen schemas, including multipart CSV upload and binary CSV export. See the checked-in [OpenAPI JSON](docs/openapi.json) and [API guide](docs/API.md).

## Testing

On December 6, 2026, the pre-version-update YUI-018 regression passed 214 checks (91 backend unit, 59 HTTP E2E, 54 frontend, 7 SQL and 3 isolated runtime). The v1.0.2 launcher smoke checks are separate; repeat the full test suite for the final version.

The latest verified development results as of December 5, 2026 are listed below. After the dependency cleanup, 204 checks passed across backend unit, HTTP E2E, frontend and database integrity suites. The three isolated runtime integration checks were verified at an earlier milestone and were not rerun in this regression pass. Both application builds succeeded.

| Suite | Passed |
| --- | ---: |
| Backend unit | 91 |
| Backend HTTP E2E (includes 6 OpenAPI checks) | 56 |
| PostgreSQL integrity | 7 |
| Runtime integration | 3 |
| Frontend unit and component | 50 |
| **Total** | **207** |

Run with the appropriate local infrastructure and migrated database available. Stop the development backend before HTTP E2E tests to prevent the live dispatcher from consuming test jobs. Run E2E tests serially because suites use shared test infrastructure and the statistics test verifies global counters. Do not run these suites against production data.

```bash
npm run test:backend
npm run test:e2e
npm run test:database
npm run test:frontend
npm run build
```

The separate runtime integration suite exercises the real asynchronous pipeline. It requires its isolated Compose infrastructure:

```bash
docker compose -f docker-compose.runtime-test.yml up -d --wait
(
  export DB_HOST=127.0.0.1 DB_PORT=55432 DB_NAME=yui_runtime_test
  export DB_USER=yui_test_user DB_PASSWORD=yui_runtime_test_password
  export REDIS_HOST=127.0.0.1 REDIS_PORT=56379
  npm run db:migrate &&
  npm run test:e2e --workspace=apps/backend -- --runInBand \
    --testRegex 'runtime\.integration-spec\.ts$'
)
docker compose -f docker-compose.runtime-test.yml stop
```

Do not run the isolated runtime test stack and the benchmark stack on the same ports simultaneously. The runtime credentials above are dedicated local test values. Frontend upload component tests mock the mutation; they do not replace real browser upload tests. OpenAPI checks verify selected contract properties rather than full specification conformance.

YUI-018 verification on December 6, 2026: 91 backend unit checks passed after environment configuration changes, 54 frontend checks passed after the documentation module was added, and both application images built successfully with four healthy services. The three new Swagger E2E checks require separate execution; these results are not a fresh full-release regression.

## Performance

The streaming pipeline was benchmarked on a MacBook Air M1 with 8 GB RAM, Node.js 24 and Docker-hosted PostgreSQL 16 / Redis 7. All three synthetic, distinct datasets completed with zero validation errors or duplicate records.

| Data rows | Processing duration | Throughput (rows/s) | Maximum sampled backend RSS |
| ---: | ---: | ---: | ---: |
| 10,000 | 0.757 s | 13,210.04 | 146.42 MiB |
| 100,000 | 10.569 s | 9,461.63 | 193.64 MiB |
| 1,000,000 | 110.090 s | 9,083.48 | 199.69 MiB |

Independent SQL checks confirmed 1,110,000 total customers and 1,110,000 distinct values for each customer identifier across the three benchmark jobs. The largest run's client-observed duration was 112.205 seconds, including upload, scheduling and polling overhead.

These are single-run measurements on the documented host, not production SLAs or a proof of leak-free operation. RSS is periodically sampled backend process memory, not peak system memory. See [PERFORMANCE.md](PERFORMANCE.md) for environment details, methodology, reproduction commands and limitations.

## Security and limitations

Implemented measures include Helmet, restricted development CORS, request identifiers, application-local rate limiting, upload validation, parameterized SQL, database constraints, centralized sanitized errors and CSV formula-injection mitigation. Swagger is disabled by default when `NODE_ENV=production` unless `SWAGGER_ENABLED=true`; the loopback-only release opts in. Documentation is read-only in the UI, not an authorization boundary. The release binds the frontend to loopback, uses a non-root backend and keeps database, queue and API service ports internal to the Compose network.

On December 5, 2026, removing the unused `@nestjs/mau` development dependency and its deployment script reduced the full npm audit findings from 25 (3 low, 20 moderate, 2 high) to 20 (1 low, 19 moderate, 0 high). The production dependency audit (`npm audit --omit=dev`) reported zero known vulnerabilities both before and after the change. Remaining findings involve `glob` and `minimatch` in development tooling dependency chains. Forced breaking upgrades were not applied; compatible updates remain follow-up work. This audit snapshot is not a guarantee of security.

Current limitations include:

- No authentication, role-based authorization or tenant isolation; local demo only.
- No distributed rate limiter, automated file retention or per-user resource quotas. The release proxy can cause requests from different clients to share a backend rate-limit identity; trusted-proxy configuration and per-client rate limiting would need explicit design for a public deployment.
- Release configuration is for local HTTP demonstration, not an internet-facing deployment. TLS termination, secret management, database least-privilege roles, backup/restore procedures, image vulnerability scanning and production monitoring require additional work.
- Automatic startup migration is designed for the single backend service in this stack, not concurrent migration execution by independently scaled replicas.
- Batch-level commits are not rolled back across an entire failed file.
- No guarantee of exactly-once processing or recovery from arbitrary infrastructure failure; additional worker ownership fencing and recovery testing are needed.
- Local file storage must remain accessible to the worker. Multi-host deployment requires additional storage and coordination design.
- Performance tests cover valid sequential datasets, not simultaneous million-record uploads or all failure scenarios.
- Full browser E2E and formal accessibility/security audits are outside the verified automated test scope.

See [SECURITY.md](docs/SECURITY.md) for details and deployment recommendations.

## Repository guide

```text
apps/
  backend/                 NestJS API, dispatcher, worker and database code
    Dockerfile             Multi-stage non-root backend runtime image
    src/                   Application modules, entities and migrations
    test/                  HTTP and runtime integration tests
  frontend/                React dashboard, state, features and UI tests
    Dockerfile             Multi-stage React build and Nginx runtime
    nginx.conf             SPA routing and API reverse proxy
scripts/                   Startup, database integrity and benchmark tools
  start.mjs                One-command release launcher and HTTP smoke checks
samples/                   Synthetic CSV sample
  customers-10000.csv
docs/
  ARCHITECTURE.md          Architecture and design trade-offs
  DATABASE.md              Data model and transactional integrity
  API.md                   Endpoint contracts and usage examples
  SECURITY.md              Security controls and known limitations
  *.tr.md                  Turkish versions of the technical guides
  openapi.json             v1.0.2 English API contract snapshot
  openapi.tr.json          v1.0.2 Turkish API contract snapshot
README.tr.md               Turkish project and setup guide
PERFORMANCE.tr.md          Turkish benchmark guide
PERFORMANCE.md             Benchmark methodology and measured results
docker-compose.yml         Local PostgreSQL and Redis infrastructure
docker-compose.release.yml Full-stack local assessment release
.dockerignore              Docker build-context exclusions
docker-compose.runtime-test.yml  Isolated integration infrastructure
.env.example               Local environment template
package.json               npm workspace scripts
```

The code and technical documentation are intended to be reviewed together. Migration files are the source of truth for the physical database schema; controller/DTO definitions and the generated OpenAPI document describe the HTTP contract. Regenerate the OpenAPI snapshot when those contracts change.

## Release verification

The Docker release environment was verified on December 5, 2026.

| Verification | Result |
| --- | --- |
| Container health checks | 4/4 healthy |
| Automatic database migration | Passed |
| Backend non-root execution | UID 1000 |
| Upload volume write access | Passed |
| Nginx reverse proxy | Passed |
| Total imports | 2 |
| Processed records | 20,000 |
| Successful customer records | 10,000 |
| Duplicate records rejected | 10,000 |
| Validation errors | 0 |
| Active imports after completion | 0 |

The same synthetic 10,000-record CSV was imported twice.
The observed statistics confirm that duplicate customer
identifiers were rejected without increasing the successful
record count.
