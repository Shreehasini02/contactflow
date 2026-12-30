import test from 'node:test';
import assert from 'node:assert/strict';
import { app } from '../src/app.js';

test('status endpoint responds with service status', async () => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  try {
    const response = await fetch(`http://localhost:${server.address().port}/api/status`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { service: 'Contact-Flow', status: 'running' });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
