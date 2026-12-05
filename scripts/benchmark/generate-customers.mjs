import { createWriteStream } from "node:fs";
import { mkdir, stat } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { pipeline } from "node:stream/promises";
import { performance } from "node:perf_hooks";

const MAX_RECORDS = 1_000_000;
const GENERATION_BATCH_SIZE = 1000;

const HEADERS = [
  "Customer ID",
  "First Name",
  "Last Name",
  "National ID",
  "Email",
  "Phone",
  "Birth Date",
  "Created Date",
];

/** Matematiksel olarak geçerli sentetik kimlik numarası üretir. */
function generateNationalId(base) {
  const digits = String(base).split("").map(Number);

  const odd = digits[0] + digits[2] + digits[4] + digits[6] + digits[8];

  const even = digits[1] + digits[3] + digits[5] + digits[7];

  const tenth = (((odd * 7 - even) % 10) + 10) % 10;

  const eleventh = (digits.reduce((sum, digit) => sum + digit, 0) + tenth) % 10;

  return `${base}${tenth}${eleventh}`;
}

/** Sentetik bir müşteri satırı oluşturur. */
function generateCustomer(base) {
  return [
    `BENCH-${base}`,
    "Benchmark",
    "Customer",
    generateNationalId(base),
    `customer-${base}@example.com`,
    "+905550000000",
    "1990-01-15",
    "2026-12-04T10:00:00Z",
  ].join(",");
}

/** CSV verilerini küçük gruplar halinde üretir. */
async function* generateCsv(count, start) {
  yield `${HEADERS.join(",")}\n`;

  let batch = [];

  for (let index = 0; index < count; index++) {
    batch.push(generateCustomer(start + index));

    if (batch.length === GENERATION_BATCH_SIZE) {
      yield `${batch.join("\n")}\n`;

      batch = [];
    }
  }

  if (batch.length > 0) {
    yield `${batch.join("\n")}\n`;
  }
}

/** CSV üretim sürecini ve dosya yazımını yönetir. */
async function main() {
  const count = Number(process.argv[2]);
  const start = Number(process.argv[3] ?? 100_000_000);

  if (!Number.isInteger(count) || count < 1 || count > MAX_RECORDS) {
    throw new Error("Record count must be between 1 and 1000000");
  }

  if (
    !Number.isInteger(start) ||
    start < 100_000_000 ||
    start + count - 1 > 999_999_999
  ) {
    throw new Error("Invalid national ID range");
  }

  const outputPath = resolve(
    process.argv[4] ?? `benchmark-output/customers-${count}.csv`,
  );

  await mkdir(dirname(outputPath), {
    recursive: true,
  });

  const startedAt = performance.now();

  await pipeline(
    generateCsv(count, start),
    createWriteStream(outputPath, {
      flags: "wx",
      highWaterMark: 64 * 1024,
    }),
  );

  const file = await stat(outputPath);

  const elapsedMs = Math.round(performance.now() - startedAt);

  console.log(
    JSON.stringify(
      {
        file: outputPath,
        records: count,
        fileSizeBytes: file.size,
        fileSizeMiB: Number((file.size / 1024 / 1024).toFixed(2)),
        generationTimeMs: elapsedMs,
        firstIdBase: start,
        lastIdBase: start + count - 1,
      },
      null,
      2,
    ),
  );
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
