const { appendFileSync } = require("node:fs");

const outputFile = process.env.BENCHMARK_MEMORY_FILE;

if (!outputFile) {
  throw new Error("BENCHMARK_MEMORY_FILE is required");
}

/** Backend process bellek kullanımını kaydeder. */
function sampleMemory() {
  const memory = process.memoryUsage();

  const sample = {
    timestamp: new Date().toISOString(),
    pid: process.pid,
    rss: memory.rss,
    heapTotal: memory.heapTotal,
    heapUsed: memory.heapUsed,
    external: memory.external,
    arrayBuffers: memory.arrayBuffers,
  };

  appendFileSync(outputFile, `${JSON.stringify(sample)}\n`);
}

// Başlangıç bellek değerini kaydeder.
sampleMemory();

// Her 500 ms'de bellek kullanımını ölçer.
const timer = setInterval(sampleMemory, 500);

// Ölçüm zamanlayıcısının kapanışı engellemesini önler.
timer.unref();
