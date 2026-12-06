# YUI DataFlow — Performance Benchmark

[English](PERFORMANCE.md) | [Türkçe](PERFORMANCE.tr.md)

**Benchmark date:** 2026-12-05  
**Ticket:** YUI-014 — High-Volume Performance Benchmark  
**Result:** PASS for all three workloads

## 1. Executive summary

YUI DataFlow successfully imported 1,000,000 synthetic customer records from a single CSV file in **110.090 seconds of backend processing time**, achieving **9,083.48 records per second**. The client observed completion after 112.205 seconds. The maximum sampled backend RSS during this run was **199.69 MiB**, and maximum sampled V8 heap usage was 90.59 MiB.

Across three sequential workloads, PostgreSQL contained exactly 1,110,000 customers, with 1,110,000 distinct customer IDs and 1,110,000 distinct national IDs. All import jobs completed with zero validation errors and zero duplicates. These are measured results for the specific test environment, not production throughput guarantees.

## 2. Environment and architecture

| Component | Configuration |
|---|---|
| Host | Apple MacBook Air M1, 8 GB RAM |
| Runtime | Node.js 24; compiled NestJS application |
| Database | PostgreSQL 16 Alpine |
| Queue | Redis 7 Alpine / BullMQ |
| Database and Redis deployment | Docker Compose; isolated benchmark project |
| Docker memory limit displayed by stats | 3.827 GiB |
| HTTP | Localhost, port 3301 |
| PostgreSQL / Redis host ports | 55432 / 56379 |
| CSV read chunk size | 64 KiB |
| Database batch size | 500 records |
| Worker concurrency configuration | 2 |
| Benchmark workload concurrency | One import at a time |
| Client polling interval | 2 seconds |
| Backend memory sampling interval | 500 ms (nominal) |

The import pipeline persists uploaded CSV files to disk and creates pending job records in PostgreSQL. A dispatcher submits pending jobs to BullMQ. The worker reads CSV content incrementally, validates UTF-8 and customer fields, and persists batches using parameterized SQL and transactions. PostgreSQL unique constraints enforce customer ID and national ID uniqueness. Job counters are updated transactionally with batch results.

## 3. Workload and methodology

- Generated synthetic customer records using `scripts/benchmark/generate-customers.mjs` without loading the entire dataset into an array.
- Used disjoint ID ranges for the 10,000, 100,000 and 1,000,000 record files.
- Submitted files through the real HTTP upload endpoint, not a direct database import.
- Ran the workloads sequentially on the same isolated, initially empty database; the database grew between runs.
- Polled job status until a terminal state and checked expected totals, successful records and zero errors or duplicates.
- Sampled the backend process with `scripts/benchmark/memory-sampler.cjs` and selected observations within each client benchmark time window.
- Independently verified customer counts, distinct identifiers and job statistics through SQL after all three workloads.

All datasets were synthetic and valid for this benchmark. National ID values were generated to satisfy the checksum algorithm; they were not sourced from actual customer records.

## 4. Measured performance

| Metric | 10,000 | 100,000 | 1,000,000 |
|---|---:|---:|---:|
| CSV size (bytes) | 1,240,081 | 12,400,081 | 124,000,081 |
| CSV size (MiB, approximate) | 1.18 | 11.83 | 118.26 |
| Expected batch count | 20 | 200 | 2,000 |
| HTTP upload duration (ms) | 50 | 139 | 556 |
| Queue wait (ms) | 97 | 1,425 | 1,214 |
| Backend processing duration (ms) | 757 | 10,569 | 110,090 |
| Backend throughput (records/s) | 13,210.04 | 9,461.63 | 9,083.48 |
| Client-observed duration (ms) | 2,069 | 12,249 | 112,205 |
| Processed records | 10,000 | 100,000 | 1,000,000 |
| Successful records | 10,000 | 100,000 | 1,000,000 |
| Validation errors | 0 | 0 | 0 |
| Duplicate records | 0 | 0 | 0 |
| Final status | completed | completed | completed |
| Benchmark assertion | PASS | PASS | PASS |

Backend throughput is calculated from processed rows and backend processing duration. Client-observed duration includes upload, queue wait, processing and polling delay. The timing fields are measured at different boundaries and are not necessarily strictly additive.

Aggregate successful records: **1,110,000**. Aggregate backend processing duration across the three independent runs: **121.416 seconds**.

## 5. Backend memory measurements

All values are in MiB (1 MiB = 1,048,576 bytes). All samples were collected from the same backend process (PID 2984).

| Metric | 10,000 | 100,000 | 1,000,000 |
|---|---:|---:|---:|
| Samples | 4 | 24 | 223 |
| Maximum sampled RSS | 146.42 | 193.64 | 199.69 |
| Average sampled RSS | 145.07 | 144.75 | 164.32 |
| Maximum sampled heap used | 64.39 | 88.50 | 90.59 |
| Average sampled heap used | 56.57 | 58.57 | 63.51 |
| Maximum sampled heap total | 109.33 | 175.83 | 178.83 |
| Average sampled heap total | 109.02 | 131.99 | 176.98 |
| Maximum sampled external memory | 7.42 | 11.45 | 11.94 |
| Average sampled external memory | 6.60 | 7.29 | 8.02 |
| Maximum sampled array buffers | 3.59 | 7.62 | 7.61 |
| Average sampled array buffers | 2.76 | 3.45 | 3.91 |

RSS is the resident memory of the backend process, not the entire system. Array buffer memory is included in external memory; the memory categories must not be summed to calculate RSS. The periodic sampler may miss short-lived peaks. The short 10,000-record run has only four observations.

Increasing workload size from 100,000 to 1,000,000 records increased maximum sampled RSS by 6.05 MiB (3.12%) and maximum sampled heap usage by 2.09 MiB (2.36%). Processing duration increased by approximately 10.42 times, while throughput decreased by approximately 4.00%. The observations are consistent with bounded buffering in the streaming and batch architecture, but do not prove constant memory usage in every scenario or the absence of memory leaks.

## 6. Database consistency and storage

Independent SQL verification after the three imports:

| Check | Observed result |
|---|---:|
| Total customers | 1,110,000 |
| Distinct customer IDs | 1,110,000 |
| Distinct national IDs | 1,110,000 |
| Completed benchmark jobs | 3 |
| Reported validation errors across jobs | 0 |
| Reported duplicate records across jobs | 0 |

All three job records reported matching total, processed and successful counts. The aggregate SQL result matched the API counters.

| PostgreSQL storage metric | Observed size |
|---|---:|
| Entire database | 360 MB |
| Customer relation (including indexes) | 352 MB |
| Customer indexes | 168 MB |
| Customer relation excluding its indexes (approximate difference) | 184 MB |

Sizes are the rounded output of PostgreSQL `pg_size_pretty`. Customer indexes account for approximately 47.7% of the reported customer relation size. The non-index difference may include auxiliary relation storage and is not a measurement of raw customer field bytes alone. Database size does not include all disk consumption, such as WAL or uploaded CSV files.

## 7. Post-benchmark Docker resource snapshot

| Metric | PostgreSQL | Redis |
|---|---:|---:|
| CPU | 1.02% | 0.75% |
| Memory usage | 177.7 MiB | 11.23 MiB |
| Displayed memory limit | 3.827 GiB | 3.827 GiB |
| Network I/O (received / sent) | 334 MB / 21 MB | 382 kB / 143 kB |
| Block I/O (read / written) | 0 B / 2.05 GB | 0 B / 4.1 kB |
| PIDs | 7 | 6 |

This is a single snapshot taken after processing, not a measurement of peak container consumption. Network and block I/O are cumulative container counters. The displayed memory limit is not an additional dedicated allocation for each container. Container memory and backend RSS are different measurements and do not constitute a complete host memory profile.

## 8. Reproduction

Prerequisites: installed project dependencies, compiled backend, Node.js 24, Docker Compose, available ports 3301, 55432 and 56379. Run commands from the repository root unless noted otherwise. Stop any prior isolated runtime application and containers using these ports first. Use a fresh benchmark database and a new output directory or unused output file names for repeated measurements; uploading the same data twice will intentionally trigger duplicate detection. Do not reset the development database.

### 8.1 Generate input files

```bash
mkdir -p benchmark-output
node scripts/benchmark/generate-customers.mjs 10000 100000000
node scripts/benchmark/generate-customers.mjs 100000 100010000
node scripts/benchmark/generate-customers.mjs 1000000 100110000
wc -l benchmark-output/customers-*.csv
```

The generator uses exclusive file creation and refuses to overwrite existing files.

### 8.2 Start the isolated infrastructure

```bash
docker compose -p yui-benchmark -f docker-compose.runtime-test.yml up -d --wait
```

In a dedicated terminal, configure the isolated database and run migrations before starting the backend:

```bash
(
  export DB_HOST=127.0.0.1 DB_PORT=55432 DB_NAME=yui_runtime_test
  export DB_USER=yui_test_user DB_PASSWORD=yui_runtime_test_password
  export REDIS_HOST=127.0.0.1 REDIS_PORT=56379 PORT=3301
  export BENCHMARK_MEMORY_FILE="$PWD/benchmark-output/memory.jsonl"
  npm run db:migrate && (
    cd apps/backend &&
    node --require ../../scripts/benchmark/memory-sampler.cjs dist/main.js
  )
)
```

The credentials above are dedicated local test settings, not production secrets. Before uploading, verify readiness and confirm the isolated customers table is empty for a fresh run.

### 8.3 Execute the workloads

In a second terminal:

```bash
node scripts/benchmark/run-benchmark.mjs 10000 &&
node scripts/benchmark/run-benchmark.mjs 100000 &&
node scripts/benchmark/run-benchmark.mjs 1000000
```

Outputs: `benchmark-output/result-10000.json`, `result-100000.json`, `result-1000000.json` and `memory.jsonl`. Preserve these outputs locally for analysis; generated large datasets and raw logs are excluded from Git.

### 8.4 Verify PostgreSQL counts

```bash
docker compose -p yui-benchmark -f docker-compose.runtime-test.yml exec -T postgres \
  psql -U yui_test_user -d yui_runtime_test -c "
SELECT COUNT(*) AS total_customers,
       COUNT(DISTINCT customer_id) AS unique_customers,
       COUNT(DISTINCT national_id) AS unique_national_ids
FROM customers;

SELECT file_name, status, total_rows, processed_rows,
       success_rows, error_rows, duplicate_rows
FROM import_jobs ORDER BY uploaded_at;

SELECT pg_size_pretty(pg_database_size(current_database())) AS database_size,
       pg_size_pretty(pg_total_relation_size('customers')) AS customers_total_size,
       pg_size_pretty(pg_indexes_size('customers')) AS customers_indexes_size;
"

docker stats --no-stream yui-benchmark-postgres-1 yui-benchmark-redis-1
```

Stop the benchmark backend using Ctrl+C in its terminal before stopping the isolated containers:

```bash
docker compose -p yui-benchmark -f docker-compose.runtime-test.yml stop
```

## 9. Limitations and interpretation

- Each workload was executed once, sequentially, using a growing database and a shared backend process. Results are not cold-start averages or statistically established latency distributions.
- The performance workloads contain valid, distinct records. Error-heavy inputs and simultaneous million-record files were not benchmarked.
- CPU utilization and peak container memory were not sampled continuously during the workload. Backend sampling has finite temporal resolution and adds a small measurement overhead.
- A temporary throughput reduction was observed near the 620,000–660,000 record range of the largest import. Its root cause was not established; no causal attribution to PostgreSQL checkpoints, disk I/O or garbage collection is made.
- The tested workload verifies single-file processing at the configured 1,000,000 record ceiling on this host. It does not establish higher capacity or production service-level objectives.
- Separate automated integration tests cover mixed records, concurrent small imports and cross-file duplicates. A manual Redis stop/start test demonstrated recovery of a pending import. These tests do not establish recovery from all crash or data-loss scenarios.

## 10. Conclusion

The measured results demonstrate that the implemented asynchronous streaming import pipeline successfully handles a single one-million-record CSV on the stated development machine. Transactional counters, database uniqueness and final record totals were verified. With throughput exceeding 9,000 records/s and maximum sampled backend RSS below 200 MiB in the largest test, the current architecture meets the tested workload without requiring a change to its 500-record batch configuration.
