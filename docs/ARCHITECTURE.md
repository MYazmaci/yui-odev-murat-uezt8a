# YUI DataFlow — System Architecture

[English](ARCHITECTURE.md) | [Türkçe](ARCHITECTURE.tr.md)

YUI DataFlow is a technical assessment implementation of asynchronous customer CSV ingestion, supporting up to 1,000,000 data records and 512 MiB per file. It separates HTTP upload acceptance from background processing. The React interface is in Turkish; API documentation and repository guides are available in English and Turkish.

## Components and boundaries

```mermaid
flowchart TD
    UI[React dashboard] --> API[NestJS REST API]
    API --> FS[Local CSV storage]
    API --> DB[(PostgreSQL)]
    Dispatcher[Import dispatcher] --> DB
    Dispatcher --> Queue[(Redis / BullMQ)]
    Queue --> Worker[Import worker]
    Worker --> Reader[Streaming CSV reader]
    FS --> Reader
    Reader --> Validation[Customer validation]
    Validation --> Batch[Transactional batch processor]
    Batch --> DB
    API --> Reports[Reporting services]
    Reports --> DB
```

- **HTTP layer:** NestJS controllers, multipart upload interceptor, request identifiers, validation, rate limiting and centralized exception handling.
- **Persistence:** PostgreSQL and TypeORM; explicit migrations, database integrity constraints and parameterized SQL for bulk insertion and aggregate reports.
- **Execution:** Redis and BullMQ schedule background jobs. The dispatcher reconciles persisted jobs with queue state. In the current runtime, the HTTP application, dispatcher and worker run in the same backend process; they are logical components, not independently deployed microservices.
- **Presentation:** React, TypeScript, Redux Toolkit, RTK Query, React Router, Vite, Lucide React and custom Sass/SCSS Modules. The UI has reusable components, light/dark themes, import history, upload, detail, reports, infrastructure health and a bilingual documentation view with diagrams.
- **Tooling:** npm workspaces, Docker Compose, Jest, Supertest, Vitest and React Testing Library.

## Local release launcher (v1.0.2)

Run `npm install` and `npm start` from the root with Docker running. `scripts/start.mjs` delegates startup and migrations to release Compose, waits for health, verifies HTTP and application assets, then attempts to open Chrome or the default browser. `npm stop` preserves volumes; `npm run logs` follows logs. Smoke checks are not full integration or browser rendering tests.

## Import lifecycle

1. The upload interceptor stores the multipart CSV on disk with an internal UUID-based filename. File extension and size are checked.
2. The service validates the original filename and CSV header and persists a pending import job. A rejected upload is cleaned up on a best-effort basis.
3. HTTP 201 returns the job metadata, not a guarantee that data processing has finished.
4. The dispatcher identifies eligible persisted jobs and schedules them using stable import UUIDs.
5. The worker starts processing the CSV. The reader incrementally validates UTF-8 and parses records.
6. Customer fields are validated and normalized. Records are passed to the batch processor in groups of at most 500.
7. Each transaction writes successful customers, rejected records and progress counters together.
8. At end of file, the total row count becomes known and the job reaches a terminal status. Unrecoverable processing errors can instead produce a failed job.
9. The client retrieves progress, summary and errors through REST endpoints; CSV error downloads are streamed.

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

Completed means processing reached EOF with no rejected records. Partially completed means processing reached EOF with validation or duplicate rejections. Failed means processing could not finish; previously committed batches may remain. Header-only files and unknown totals are handled separately from ordinary non-empty imports.

## Data integrity and concurrency

The database is the final authority for Customer ID and National ID uniqueness. Parameterized bulk inserts use PostgreSQL conflict handling rather than a race-prone read-before-insert check. Concurrent jobs competing for a unique value do not both insert it. Which job wins depends on transaction execution order.

The batch processor locks the corresponding import job row, checks its progress checkpoint and commits customer inserts, error inserts and counters atomically. A replay can skip records already committed. Deadlock and serialization failures are eligible for bounded transaction retries. This is batch-level atomicity, not all-or-nothing atomicity for the entire CSV file.

Worker concurrency is configured as two. Stable queue identifiers and persisted state reduce duplicate scheduling, but do not establish exactly-once processing across arbitrary crashes or Redis data loss. Additional ownership fencing, recovery testing and operational reconciliation would be required for a distributed deployment.

## Memory and resource management

Files are stored on disk rather than held in a single in-memory upload buffer. Incremental CSV parsing, bounded record sizes and batches of at most 500 records keep application buffering bounded. CSV error exports use bounded keyset batches and Node.js stream backpressure.

The application enforces per-file size and row-count limits. These do not limit total accumulated disk usage or concurrent users' combined resource use. Retention and quotas are future work.

## Progress and reporting

The import job maintains processed, successful, invalid and duplicate counters. The invariant is:

```text
processedRows = successRows + errorRows + duplicateRows
```

A percentage is unavailable while the total row count is unknown. The client shows indeterminate progress rather than estimating an unsupported percentage. Elapsed processing time, queue wait time and throughput are reported separately.

Global statistics aggregate the import job counters with PostgreSQL COUNT, SUM, FILTER and COALESCE. This avoids scanning the customer table. The aggregate query's cost still increases with the number of import jobs. Dashboard statistics and import history are separate HTTP queries and can reflect slightly different snapshots during active processing.

Error reports support category filtering and server-side pagination. CSV exports stream records instead of constructing an entire response buffer. The UI displays final summary and error reports after the import reaches a terminal state.

## Frontend state and navigation

Redux Toolkit owns shared UI state (theme and sidebar). RTK Query owns remote query/mutation state, caching, invalidation and polling. The dashboard refreshes statistics and recent jobs periodically, while the detail page polls active jobs and stops polling once a terminal state is observed. History and error pagination/filter parameters are represented in the URL. File selection remains local component state. Upload acceptance redirects to job details; no fabricated upload or processing percentage is presented.

## Security and operational scope

See [SECURITY.md](SECURITY.md). The current project is a local technical assessment, not an authenticated multi-tenant service. Swagger is enabled outside production or with `SWAGGER_ENABLED=true`. The local release opts in by default and binds Nginx to loopback. The docs UI disables API submission methods; this is not access control.

## Performance evidence

The recorded benchmark sequence used synthetic datasets of 10,000, 100,000 and 1,000,000 records on a MacBook Air M1 with 8 GB RAM and local Docker infrastructure. The largest import processed 1,000,000 records in 110.09 seconds (approximately 9,083 records/s), with a highest sampled backend RSS of 199.69 MiB. Across the three imports, the benchmark database contained 1,110,000 unique customer records. These are observed results for the documented environment, not production guarantees or proof of a universal memory bound.

See [PERFORMANCE.md](../PERFORMANCE.md) for methodology, timing definitions, environment and limitations.

## Testing and trade-offs

The project uses backend unit tests, HTTP E2E tests, SQL integrity checks, isolated runtime integration tests, frontend unit/component tests and OpenAPI contract checks. As of December 5, 2026, the reported cumulative successful total is 207 checks across the existing suites (91 backend unit, 56 backend E2E, 7 SQL, 3 runtime and 50 frontend). These suites were run at different points during implementation; this is not a single fresh full-release test run. Browser-based E2E coverage is not implemented.

PostgreSQL was chosen for integrity and transactional bulk insertion. Redis/BullMQ separates job execution from upload requests. Disk storage and incremental parsing reduce buffering costs. Moderate batch size and limited worker concurrency trade maximum parallelism for controlled resource consumption. Local storage and a single runtime simplify an assessment deployment but limit horizontal scaling. Authentication, centralized monitoring, retention, distributed rate limiting, additional failure recovery and multi-instance performance tests are future work.

## Detailed flowcharts

### Full system architecture

```mermaid
flowchart TD
    U["Browser"] --> N["Nginx :80 · host 127.0.0.1:8080"]
    N --> F["React SPA"]
    F -->|/api| N
    N -->|"strip /api"| A["NestJS API :3000"]
    subgraph B["Single backend runtime"]
      A --> H["Health / Readiness"]
      A --> S["Swagger EN / TR"]
      A --> I["ImportsService"]
      A --> R["ImportReportService"]
      D["ImportDispatcherService"] --> QP["ImportQueueService"]
      W["ImportProcessor"] --> P["ImportProcessingService"]
      P --> C["CsvReaderService"]
      C --> V["CustomerValidationService"]
      V --> T["CustomerBatchService"]
    end
    I -->|pending| DB[(PostgreSQL)]
    I --> FS[(Uploads volume)]
    D -->|reconcile| DB
    QP --> Q[(Redis / BullMQ)]
    Q -->|job UUID| W
    FS --> C
    T -->|transaction| DB
    R --> DB
    H --> DB
    H --> Q
```

### Backend module dependencies

```mermaid
flowchart TD
    RuntimeModule --> AppModule
    RuntimeModule --> ImportWorkerModule
    AppModule --> ConfigModule
    AppModule --> TypeOrmModule
    AppModule --> DatabaseModule
    AppModule --> RedisModule
    AppModule --> HealthModule
    AppModule --> ImportsModule
    AppModule --> ThrottlerModule
    ImportWorkerModule --> QueueModule
    ImportWorkerModule --> ImportsModule
    ImportWorkerModule --> Dispatcher[ImportDispatcherService]
    ImportWorkerModule --> Processor[ImportProcessor]
    DatabaseModule --> TypeOrmModule
    QueueModule --> BullModule
```

### Frontend state and routing

```mermaid
flowchart TD
    Root[React root] --> Router[AppRouter / MainLayout]
    Root --> Store[Redux store]
    Router --> Pages[Dashboard / NewImport / History / Detail / Health / Documentation]
    Store --> UI[ui.slice - theme and sidebar]
    Store --> RTK[baseApi - RTK Query]
    Pages -->|queries and mutations| RTK
    Pages -->|shared UI| UI
    RTK --> Proxy["/api proxy"]
    Pages -->|local file state| File[File selection]
    Pages -->|URL params| Params[Pagination and filters]
    RTK --> Cache[Cache / polling / invalidation]
    Pages -->|documentation links| SW[Swagger EN / TR]
```

### CSV import algorithm

```mermaid
flowchart TD
    U[Upload multipart file] --> M[Multer - disk storage]
    M --> H{Valid file and header?}
    H -->|No| Reject[Reject request / best-effort cleanup]
    H -->|Yes| J[Persist pending job]
    J --> Accepted[HTTP 201 - accepted]
    J --> D[Dispatcher]
    D --> Q[BullMQ job]
    Q --> W[Worker - startImport]
    W --> R[Read logical CSV record / UTF-8]
    R --> CP{Already committed?}
    CP -->|Yes| Next{More records?}
    CP -->|No| V[Validate and normalize]
    V --> B[Collect result in batch]
    B --> Full{500 records?}
    Full -->|Yes| Tx[processBatch / commit]
    Full -->|No| Next
    Tx --> Next
    Next -->|Yes| R
    Next -->|No| Flush[Commit remaining batch if any]
    Flush --> EOF[completeImport - total rows known]
    EOF --> Rej{Any rejection?}
    Rej -->|No| Done[completed]
    Rej -->|Yes| Partial[partially_completed]
    W -.->|fatal processing error| Failed[failed]
    R -.->|fatal parse error| Failed
    Tx -.->|unrecoverable error| Failed
```

### Queue and dispatcher lifecycle

```mermaid
flowchart TD
    Start[Bootstrap / timer] --> Scan["Scan pending / processing · UUID keyset · limit 100"]
    Scan --> State{BullMQ state}
    State -->|unknown + pending| Enqueue[enqueueIfMissing - job ID equals import UUID]
    State -->|failed or completed| Fail[Conditional failed update for nonterminal DB job]
    State -->|other states| Keep[No state change]
    Enqueue --> Next[Next job / next scan]
    Fail --> Next
    Keep --> Next
    Next -->|2 seconds after cycle| Scan
    Enqueue --> Q[(customer-imports)]
    Q --> W[process-csv / concurrency 2 / attempts 1]
```

### Transaction and duplicate detection

```mermaid
flowchart TD
    A[Validate batch size and order] --> B[BEGIN / SELECT FOR UPDATE]
    B --> C{Job processing and checkpoint valid?}
    C -->|fully replayed batch| S[Return existing counters / no inserts]
    C -->|invalid| R[Rollback / error]
    C -->|next contiguous batch| D[Split valid and invalid records]
    D --> E[Bulk INSERT ON CONFLICT DO NOTHING RETURNING row numbers]
    E --> F[Valid records not returned become duplicates]
    F --> G[Bulk insert validation and duplicate errors]
    G --> H[Update all job counters]
    H --> I[COMMIT]
    E -.-> R
    G -.-> R
    H -.-> R
    R --> J{Retryable SQLSTATE and attempts left?}
    J -->|Yes| K[Bounded backoff and retry]
    K --> B
    J -->|No| L[Propagate failure]
```

### Database ER diagram

```mermaid
erDiagram
    IMPORT_JOBS ||--o{ CUSTOMERS : contains
    IMPORT_JOBS ||--o{ IMPORT_ERRORS : records
    IMPORT_JOBS {
      uuid id PK
      varchar storage_key UK
      varchar file_name
      bigint file_size
      enum status
      int total_rows
      int processed_rows
      int success_rows
      int error_rows
      int duplicate_rows
    }
    CUSTOMERS {
      bigint id PK
      uuid import_job_id FK
      int source_row_number
      varchar customer_id UK
      varchar national_id UK
      varchar first_name
      varchar last_name
      varchar email
      varchar phone
      date birth_date
      timestamptz created_date
    }
    IMPORT_ERRORS {
      bigint id PK
      uuid import_job_id FK
      int row_number
      enum error_type
      text error_reason
      jsonb raw_data
      timestamptz created_at
    }
```

### Reporting and progress

```mermaid
flowchart TD
    DB[(PostgreSQL)] --> J[import_jobs counters]
    DB --> E[import_errors]
    J --> Stats[COUNT / SUM / FILTER / COALESCE]
    J --> Detail[Progress and summary]
    E --> List[Filtered pagination]
    E --> Export[Keyset batches / CSV escaping]
    Export --> Stream[Readable / HTTP stream]
    Stats --> UI[Dashboard / RTK Query]
    Detail --> UI
    List --> UI
    Stream --> Download[CSV attachment]
```

### HTTP error handling

```mermaid
flowchart TD
    Req[HTTP request] --> Helmet[Helmet / request context / CORS]
    Helmet --> Guard[Throttler guard]
    Guard --> Controller[Controller / validation / service]
    Controller -->|success| Resp[HTTP response]
    Guard -->|limit exceeded| Filter[Global exception filter]
    Controller -->|exception| Filter
    Filter --> Check{Headers sent?}
    Check -->|Yes| Terminate[Terminate response stream]
    Check -->|No| Safe[Sanitized error / request ID]
    Safe --> Resp
    Resp --> Logs[Structured HTTP log]
```

### Docker startup and deployment

```mermaid
flowchart TD
    Compose[Docker Compose release] --> PG[PostgreSQL healthy]
    Compose --> Redis[Redis healthy]
    PG --> Mig[Backend - TypeORM migration]
    Redis --> Mig
    Mig --> API[NestJS / worker / readiness]
    API --> NG[Nginx / React]
    Browser[Host browser :8080] --> NG
    NG -->|internal :3000| API
    PG --- PV[(postgres_data)]
    Redis --- RV[(redis_data)]
    API --- UV[(uploads_data)]
```

Diagrams are logical views of the current implementation. ER lists selected columns; composite uniqueness is `(import_job_id, source_row_number)` for customers and `(import_job_id, row_number)` for errors. Migrations and entities remain authoritative. A dispatcher does not automatically re-enqueue an unknown processing job after Redis data loss.
