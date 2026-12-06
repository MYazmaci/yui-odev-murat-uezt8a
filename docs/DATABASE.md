# YUI DataFlow — Database Design

[English](DATABASE.md) | [Türkçe](DATABASE.tr.md)

PostgreSQL is the authoritative store for import metadata, valid customers and rejection records. TypeORM entities and explicit migrations define the schema. The initial migration is located under `apps/backend/src/database/migrations/`. Automatic schema synchronization is disabled; apply migrations before running the application.

## Logical model

```mermaid
erDiagram
    IMPORT_JOBS ||--o{ CUSTOMERS : contains
    IMPORT_JOBS ||--o{ IMPORT_ERRORS : records
```

| Table | Responsibility |
| --- | --- |
| `import_jobs` | File metadata, lifecycle state, counters and timestamps |
| `customers` | Accepted and normalized customer records, associated with the source job and CSV record number |
| `import_errors` | Rejected CSV record number, error category, safe reason and creation time |

The entity and migration source files are the definitive physical schema. This document describes the logical model and integrity rules, rather than duplicating every column definition.

## Integrity model

- Import jobs use UUID identifiers. Internal file storage keys are unique.
- Customers have unique Customer ID and National ID values across imports, and unique source record identity within an import.
- Error records are associated with a job and a source row, with one rejection record per rejected source row.
- Customer and error references must point to an existing import job.
- Counters are non-negative; processed records equal successful, invalid and duplicate records combined. The known total cannot be exceeded.
- CSV source record numbering includes the header, so customer records start at record number 2. For quoted multiline CSV fields this is a logical record number, not necessarily a physical text line number.
- National ID format is validated by the database and the application additionally checks the Turkish identification number checksum. This is not an identity registry lookup.

## Transactions and duplicate detection

A batch transaction locks the import job record, validates the processing checkpoint, performs parameterized bulk customer insertion with conflict handling, inserts errors and updates the counters. Unique constraints resolve concurrent conflicts across files. Previously committed batches remain if a later batch fails. Checkpoint-based replay skips committed source rows; the design does not promise exactly-once execution under all infrastructure failures.

Indexes supporting uniqueness, import history and error reporting are defined in the migration. The error report uses ordered pagination and keyset batches for streaming export. Global statistics aggregate the import job table rather than scanning all customers.

## Inspect and verify the schema locally

Run from the repository root with development PostgreSQL running:

```sh
npm run db:migrate
npm run db:show
npm run test:database
```

The last command runs the existing seven database integrity checks in a rollback transaction. Do not apply development migration or test commands to a production database without reviewing the target connection and operation.

To inspect the actual tables using PostgreSQL's interactive client:

```sh
docker compose exec postgres psql -U yui_user -d yui_dataflow
```

```sql
\d+ import_jobs
\d+ customers
\d+ import_errors
```

To inspect the current aggregate counters:

```sql
SELECT COUNT(*) AS total_imports,
       COUNT(*) FILTER (WHERE status IN ('pending', 'processing')) AS active_imports,
       COALESCE(SUM(processed_rows), 0) AS processed_rows,
       COALESCE(SUM(success_rows), 0) AS success_rows,
       COALESCE(SUM(error_rows), 0) AS error_rows,
       COALESCE(SUM(duplicate_rows), 0) AS duplicate_rows
FROM import_jobs;
```

See [ARCHITECTURE.md](ARCHITECTURE.md) for processing boundaries and [PERFORMANCE.md](../PERFORMANCE.md) for measured performance. Database backup, retention, partitioning and multi-instance operational recovery are outside the current assessment scope.
