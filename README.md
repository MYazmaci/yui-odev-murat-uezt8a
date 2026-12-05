# YUI DataFlow

**High-volume customer CSV import and processing system**

YUI DataFlow is a full-stack technical assessment implementation that accepts customer CSV files, processes records asynchronously, validates and normalizes customer data, detects duplicate identifiers, and provides progress tracking and error reports through a REST API and a Turkish-language React dashboard.

The system supports up to **1,000,000 data records per import** and **512 MiB per CSV file**. Its disk-backed upload, streaming parser and transactional batch processing design avoids buffering an entire input file in application memory.

> Local assessment and demonstration software. Use synthetic data only. Authentication, authorization and production operational controls are not implemented; do not expose this application to untrusted users as-is.

## Contents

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
| Development infrastructure | Docker Compose, npm workspaces, Git |

## Local development

### Prerequisites

- Node.js 24 (the development and benchmark environment used Node.js 24).
- npm with workspace support.
- Docker Engine or Docker Desktop with Docker Compose v2.
- Available local ports 3000, 5173, 5432 and 6379.

Commands below are run from the repository root. The current Compose development configuration starts PostgreSQL and Redis; the application processes are started separately. Full application containerization is tracked as the final release step.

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
| Swagger UI (non-production) | http://localhost:3000/docs |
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

Alternatively, upload using the REST API:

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

Implemented measures include Helmet, restricted development CORS, request identifiers, application-local rate limiting, upload validation, parameterized SQL, database constraints, centralized sanitized errors and CSV formula-injection mitigation. Swagger is disabled by default when `NODE_ENV=production`.

On December 5, 2026, removing the unused `@nestjs/mau` development dependency and its deployment script reduced the full npm audit findings from 25 (3 low, 20 moderate, 2 high) to 20 (1 low, 19 moderate, 0 high). The production dependency audit (`npm audit --omit=dev`) reported zero known vulnerabilities both before and after the change. Remaining findings involve `glob` and `minimatch` in development tooling dependency chains. Forced breaking upgrades were not applied; compatible updates remain follow-up work. This audit snapshot is not a guarantee of security.

Current limitations include:

- No authentication, role-based authorization or tenant isolation; local demo only.
- No distributed rate limiter, automated file retention or per-user resource quotas.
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
    src/                   Application modules, entities and migrations
    test/                  HTTP and runtime integration tests
  frontend/                React dashboard, state, features and UI tests
scripts/                   Database integrity and benchmark tools
samples/                   Synthetic CSV sample
  customers-10000.csv
docs/
  ARCHITECTURE.md          Architecture and design trade-offs
  DATABASE.md              Data model and transactional integrity
  API.md                   Endpoint contracts and usage examples
  SECURITY.md              Security controls and known limitations
  openapi.json             Generated API contract snapshot
PERFORMANCE.md             Benchmark methodology and measured results
docker-compose.yml         Local PostgreSQL and Redis infrastructure
docker-compose.runtime-test.yml  Isolated integration infrastructure
.env.example               Local environment template
package.json               npm workspace scripts
```

The code and technical documentation are intended to be reviewed together. Migration files are the source of truth for the physical database schema; controller/DTO definitions and the generated OpenAPI document describe the HTTP contract. Regenerate the OpenAPI snapshot when those contracts change.
