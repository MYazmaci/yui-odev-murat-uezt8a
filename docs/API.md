# YUI DataFlow — REST API

[English](API.md) | [Türkçe](API.tr.md)

The development backend listens on `http://localhost:3000`. Swagger UI is available at `/docs` outside production or when `SWAGGER_ENABLED=true`, with English at `/docs/en/` and Turkish at `/docs/tr/`. Each language path also exposes `openapi.json` and `openapi.yaml`; the original `/docs` paths remain available. The checked-in [OpenAPI specification](openapi.json) documents the API as generated on December 5, 2026. It is the v1.0.0 snapshot; inspect the running document for the current localized descriptions. Regenerate the snapshot when controller or DTO contracts change.

The frontend uses the `/api` proxy prefix in development, which is stripped before forwarding requests to NestJS. Direct backend requests in the examples below do not use that prefix. For the release, use `http://localhost:8080/api` as the API base and `/api/docs/en/` or `/api/docs/tr/` for Swagger. The local release enables Swagger by default; set `YUI_RELEASE_SWAGGER_ENABLED=false` to disable it. UI submission methods are disabled. API identifiers and response values are not translated.

## Endpoints

| Method | Path | Successful status | Purpose |
| --- | --- | --- | --- |
| GET | `/` | 200 | Welcome message |
| GET | `/health` | 200 | Application liveness |
| GET | `/health/ready` | 200 | PostgreSQL and Redis readiness; 503 when unavailable |
| POST | `/imports/upload` | 201 | Accept a CSV and create an import job |
| GET | `/imports` | 200 | Paginated import history |
| GET | `/imports/statistics` | 200 | Global counters |
| GET | `/imports/{id}` | 200 | Import metadata, counters and progress |
| GET | `/imports/{id}/summary` | 200 | Summary and rates |
| GET | `/imports/{id}/errors` | 200 | Paginated rejection records |
| GET | `/imports/{id}/errors/export` | 200 | Streaming CSV error report |

Import IDs are UUID v4. Pagination defaults to page 1 and limit 20; page is bounded at 100,000 and limit at 100. Error filtering accepts `validation` or `duplicate`. The OpenAPI document defines individual request and response schemas.

## Example workflow

From the repository root, with the backend and its infrastructure running:

```sh
curl -fsS http://localhost:3000/health/ready
curl -fsS -F 'file=@samples/customers-10000.csv' \
  http://localhost:3000/imports/upload
```

Copy the returned job ID into the following shell variable. Replace the placeholder before running the commands:

```sh
ID='REPLACE_WITH_RETURNED_JOB_UUID'
curl -fsS "http://localhost:3000/imports/$ID"
curl -fsS 'http://localhost:3000/imports?page=1&limit=20'
curl -fsS http://localhost:3000/imports/statistics
curl -fsS "http://localhost:3000/imports/$ID/summary"
curl -fsS "http://localhost:3000/imports/$ID/errors?page=1&limit=20&errorType=duplicate"
curl -fsS "http://localhost:3000/imports/$ID/errors/export" -o import-errors.csv
```

Uploading returns HTTP 201 with metadata for a pending job. Poll the details endpoint at a reasonable interval until the status is `completed`, `partially_completed` or `failed`. A successful upload does not guarantee that the records will pass validation. Reports can change while an import is active; the dashboard displays final reports after a terminal state. Re-uploading the same sample can produce duplicates. Some sample IDs may already exist in a development database.

## CSV input contract

The multipart field is `file`. Send one `.csv` file with exactly these headers in order:

```csv
Customer ID,First Name,Last Name,National ID,Email,Phone,Birth Date,Created Date
```

The maximum file size is 512 MiB and the maximum number of data records is 1,000,000. Size and header validation occur on upload; record-level checks and the row-count limit are enforced during background processing. A failure late in the file does not roll back previously committed batches.

## Response conventions

Import metadata includes file name, file size (a decimal string representing bytes), status, counters, timestamps, failure reason and progress metrics. Unknown total rows, progress percentage and unavailable timestamps or durations may be null. Rejected rows are the sum of validation failures and duplicates. Rate values are percentages, not fractions.

Paginated responses contain `items` and `pagination` (`page`, `limit`, `total`, `totalPages`). Error records expose the source record number, category, reason and creation time; they exclude raw rejected customer data. Global statistics report total/active imports and processed/success/error/duplicate counts across all jobs.

The CSV export returns `text/csv; charset=utf-8`, an attachment filename in `Content-Disposition`, and a no-store cache policy. A streaming response interrupted after headers were sent may terminate without a normal JSON error body.

## Error handling and request limits

Common error responses use `statusCode`, `error`, `message`, `requestId` and `timestamp`. Readiness 503 is a special structured response containing dependency statuses. HTTP request identifiers can be used to correlate failures with logs. Typical errors include 400 for malformed input, 404 for unknown jobs, 413 for oversized uploads, 429 for rate limits and 500 for unexpected server failures.

The default application-local limit is 120 requests per 60 seconds; uploads are limited to 20 per 60 seconds. These are not distributed limits or authentication. See [SECURITY.md](SECURITY.md) for exposure restrictions.

## Contract checks

The six Swagger E2E tests cover UI delivery, document metadata, all ten operations, the required schema names, multipart upload and streaming CSV response contracts. They are not a complete OpenAPI conformance test or a substitute for the runtime API tests.

The YUI-018 changes add three E2E checks for the English alias, Turkish contract preservation and both UI routes. Their execution results must be verified separately.
