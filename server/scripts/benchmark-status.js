import { performance } from 'node:perf_hooks';
import { app } from '../src/app.js';

const requestCount = 100;
const concurrency = 5;
const server = app.listen(0, '127.0.0.1');
await new Promise((resolve, reject) => {
  server.once('listening', resolve);
  server.once('error', reject);
});

const url = `http://127.0.0.1:${server.address().port}/api/status`;
const durations = [];
let nextRequest = 0;
let failures = 0;

async function runWorker() {
  while (nextRequest < requestCount) {
    nextRequest += 1;
    const started = performance.now();
    try {
      const response = await fetch(url);
      const body = await response.json();
      if (!response.ok || body.status !== 'running') failures += 1;
    } catch {
      failures += 1;
    } finally {
      durations.push(performance.now() - started);
    }
  }
}

try {
  const started = performance.now();
  await Promise.all(Array.from({ length: concurrency }, runWorker));
  const elapsed = performance.now() - started;
  durations.sort((a, b) => a - b);
  const average = durations.reduce((sum, value) => sum + value, 0) / durations.length;
  const p95 = durations[Math.ceil(durations.length * 0.95) - 1];
  console.log(JSON.stringify({
    requests: requestCount,
    concurrency,
    failures,
    elapsedMs: Number(elapsed.toFixed(2)),
    requestsPerSecond: Number((requestCount / (elapsed / 1000)).toFixed(2)),
    averageMs: Number(average.toFixed(2)),
    p95Ms: Number(p95.toFixed(2)),
  }, null, 2));
  if (failures) process.exitCode = 1;
} finally {
  await new Promise((resolve) => server.close(resolve));
}
