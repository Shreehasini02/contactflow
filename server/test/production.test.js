import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../src/app.js';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const builtClientDir = path.resolve(currentDir, '../../client/dist');

test('production static serving returns SPA index.html for client routes while keeping /api 404 JSON', async () => {
  const app = createApp({
    jwtSecret: 'production-test-secret-at-least-32-chars',
    cookieSecure: false,
    staticDir: builtClientDir,
  });

  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    // Health endpoint still responds with JSON
    const statusRes = await fetch(`${baseUrl}/api/status`);
    assert.equal(statusRes.status, 200);
    assert.deepEqual(await statusRes.json(), { service: 'Contact-Flow', status: 'running' });

    // Unknown API route still returns JSON 404 (not index.html)
    const missingApi = await fetch(`${baseUrl}/api/unknown-route`);
    assert.equal(missingApi.status, 404);
    const missingBody = await missingApi.json();
    assert.equal(missingBody.error.code, 'NOT_FOUND');

    // Deep-linked SPA route serves index.html
    const spaRes = await fetch(`${baseUrl}/workspace/dashboard`);
    assert.equal(spaRes.status, 200);
    const spaHtml = await spaRes.text();
    assert.ok(spaHtml.includes('<div id="root"></div>'));
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
