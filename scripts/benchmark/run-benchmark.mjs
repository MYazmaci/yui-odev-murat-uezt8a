import { openAsBlob } from "node:fs";
import { stat, writeFile } from "node:fs/promises";
import { basename, resolve } from "node:path";
import { performance } from "node:perf_hooks";
import { setTimeout as delay } from "node:timers/promises";

const BASE_URL = "http://127.0.0.1:3301";

const POLL_INTERVAL_MS = 2000;
const MAX_WAIT_MS = 30 * 60 * 1000;

const TERMINAL_STATUSES = ["completed", "partially_completed", "failed"];

/** HTTP yanıtının başarılı olduğunu doğrular. */
async function readResponse(response) {
  const body = await response.json();

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${JSON.stringify(body)}`);
  }

  return body;
}

/** CSV dosyasını belleğe tamamen yüklemeden gönderir. */
async function uploadCsv(filePath) {
  const blob = await openAsBlob(filePath, {
    type: "text/csv",
  });

  const form = new FormData();

  form.append("file", blob, basename(filePath));

  const startedAt = performance.now();

  const response = await fetch(`${BASE_URL}/imports/upload`, {
    method: "POST",
    body: form,
    signal: AbortSignal.timeout(300_000),
  });

  const job = await readResponse(response);

  return {
    job,
    uploadTimeMs: Math.round(performance.now() - startedAt),
  };
}

/** Aktarım tamamlanana kadar durumunu takip eder. */
async function waitForImport(jobId, expectedRows) {
  const deadline = Date.now() + MAX_WAIT_MS;

  while (Date.now() < deadline) {
    const response = await fetch(`${BASE_URL}/imports/${jobId}`, {
      signal: AbortSignal.timeout(10_000),
    });

    const job = await readResponse(response);

    const estimatedProgress = (
      (job.processedRows / expectedRows) *
      100
    ).toFixed(2);

    console.log(
      `[${new Date().toISOString()}] ` +
        `Status: ${job.status} | ` +
        `Rows: ${job.processedRows}/${expectedRows} | ` +
        `Progress: ${estimatedProgress}% | ` +
        `Speed: ${job.progress.rowsPerSecond ?? 0}/s`,
    );

    if (TERMINAL_STATUSES.includes(job.status)) {
      return job;
    }

    await delay(POLL_INTERVAL_MS);
  }

  throw new Error(`Benchmark timed out for import ${jobId}`);
}

/** Beklenen kayıtların eksiksiz işlendiğini doğrular. */
function validateResult(job, expectedRows) {
  return (
    job.status === "completed" &&
    job.totalRows === expectedRows &&
    job.processedRows === expectedRows &&
    job.successRows === expectedRows &&
    job.errorRows === 0 &&
    job.duplicateRows === 0 &&
    job.failureReason === null
  );
}

/** Benchmark çalıştırır ve ölçümleri JSON olarak saklar. */
async function main() {
  const expectedRows = Number(process.argv[2]);

  if (
    !Number.isInteger(expectedRows) ||
    expectedRows < 1 ||
    expectedRows > 1_000_000
  ) {
    throw new Error("Invalid benchmark record count");
  }

  const filePath = resolve(`benchmark-output/customers-${expectedRows}.csv`);

  const file = await stat(filePath);

  const readinessResponse = await fetch(`${BASE_URL}/health/ready`, {
    signal: AbortSignal.timeout(5000),
  });

  await readResponse(readinessResponse);

  const benchmarkStartedAt = new Date().toISOString();
  const startedAt = performance.now();

  const { job, uploadTimeMs } = await uploadCsv(filePath);

  console.log(`Import Job ID: ${job.id}`);

  const completedJob = await waitForImport(job.id, expectedRows);

  const benchmarkFinishedAt = new Date().toISOString();

  const result = {
    benchmarkStartedAt,
    benchmarkFinishedAt,
    jobId: job.id,
    fileName: basename(filePath),
    fileSizeBytes: file.size,
    expectedRows,

    status: completedJob.status,
    totalRows: completedJob.totalRows,
    processedRows: completedJob.processedRows,
    successRows: completedJob.successRows,
    errorRows: completedJob.errorRows,
    duplicateRows: completedJob.duplicateRows,

    uploadTimeMs,
    queueWaitMs: completedJob.progress.queueWaitMs,
    processingTimeMs: completedJob.progress.elapsedMs,
    rowsPerSecond: completedJob.progress.rowsPerSecond,

    clientObservedTimeMs: Math.round(performance.now() - startedAt),

    passed: validateResult(completedJob, expectedRows),
  };

  const outputPath = resolve(`benchmark-output/result-${expectedRows}.json`);

  await writeFile(outputPath, JSON.stringify(result, null, 2));

  console.log("\nBENCHMARK RESULT");
  console.log(JSON.stringify(result, null, 2));

  if (!result.passed) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
