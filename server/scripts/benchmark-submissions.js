import 'dotenv/config';
import { performance } from 'node:perf_hooks';
import { app } from '../src/app.js';
import { prisma } from '../src/db.js';
import { hashPassword } from '../src/auth.js';

const requestCount = 100;
const concurrency = 5;

const server = app.listen(0, '127.0.0.1');
await new Promise((resolve, reject) => {
  server.once('listening', resolve);
  server.once('error', reject);
});

const baseUrl = `http://127.0.0.1:${server.address().port}`;
const durations = [];
let nextRequest = 0;
let failures = 0;
let benchmarkUserId = null;

async function runWorker(url) {
  while (nextRequest < requestCount) {
    nextRequest += 1;
    const requestNumber = nextRequest;
    const started = performance.now();
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: `Benchmark User ${requestNumber}`,
          email: `bench-${requestNumber}@example.com`,
          message: `Performance benchmark submission #${requestNumber}`,
        }),
      });
      const body = await response.json();
      if (response.status !== 201 || !body?.submission?.id) failures += 1;
    } catch {
      failures += 1;
    } finally {
      durations.push(performance.now() - started);
    }
  }
}

try {
  const passwordHash = await hashPassword('BenchmarkOnlyPass123!');
  const user = await prisma.user.create({
    data: {
      email: `benchmark-${Date.now()}@example.com`,
      name: 'Benchmark Temp User',
      passwordHash,
    },
    select: { id: true },
  });
  benchmarkUserId = user.id;

  const form = await prisma.form.create({
    data: {
      userId: user.id,
      name: 'Benchmark Temp Form',
      active: true,
    },
    select: { id: true },
  });

  const submitUrl = `${baseUrl}/api/submit/${form.id}`;

  const started = performance.now();
  await Promise.all(Array.from({ length: concurrency }, () => runWorker(submitUrl)));
  const elapsed = performance.now() - started;

  const persistedCount = await prisma.submission.count({ where: { formId: form.id } });

  durations.sort((a, b) => a - b);
  const average = durations.reduce((sum, value) => sum + value, 0) / durations.length;
  const min = durations[0];
  const max = durations[durations.length - 1];
  const p50 = durations[Math.ceil(durations.length * 0.5) - 1];
  const p95 = durations[Math.ceil(durations.length * 0.95) - 1];

  console.log(JSON.stringify({
    endpoint: '/api/submit/:formId',
    nodeVersion: process.version,
    requests: requestCount,
    concurrency,
    persistedCount,
    failures,
    elapsedMs: Number(elapsed.toFixed(2)),
    requestsPerSecond: Number((requestCount / (elapsed / 1000)).toFixed(2)),
    minMs: Number(min.toFixed(2)),
    averageMs: Number(average.toFixed(2)),
    p50Ms: Number(p50.toFixed(2)),
    p95Ms: Number(p95.toFixed(2)),
    maxMs: Number(max.toFixed(2)),
  }, null, 2));

  if (failures || persistedCount !== requestCount) process.exitCode = 1;
} finally {
  if (benchmarkUserId) {
    await prisma.user.delete({ where: { id: benchmarkUserId } });
  }
  await new Promise((resolve) => server.close(resolve));
  await prisma.$disconnect();
}
