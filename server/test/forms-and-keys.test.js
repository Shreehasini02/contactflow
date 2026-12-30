import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createApp } from '../src/app.js';
import { hashApiKey } from '../src/apiKeys.js';

const TEST_SECRET = 'forms-keys-test-secret-at-least-32-chars';

function pickSelect(record, select) {
  if (!select) return { ...record };
  const picked = {};
  for (const [key, enabled] of Object.entries(select)) {
    if (key === '_count') {
      picked._count = { submissions: record._submissionCount ?? 0 };
    } else if (enabled) {
      picked[key] = record[key];
    }
  }
  return picked;
}

function createFakeDb() {
  const users = new Map();
  const forms = new Map();
  const apiKeys = new Map();

  return {
    _apiKeys: apiKeys,
    user: {
      async findUnique({ where, select }) {
        const found = where.id
          ? users.get(where.id)
          : [...users.values()].find((u) => u.email === where.email);
        return found ? pickSelect(found, select) : null;
      },
      async create({ data, select }) {
        const now = new Date().toISOString();
        const user = { id: randomUUID(), ...data, name: data.name ?? null, createdAt: now, updatedAt: now };
        users.set(user.id, user);
        return pickSelect(user, select);
      },
    },
    form: {
      async findMany({ where, select }) {
        return [...forms.values()]
          .filter((f) => f.userId === where.userId)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .map((f) => pickSelect(f, select));
      },
      async findFirst({ where, select }) {
        const found = forms.get(where.id);
        if (!found || found.userId !== where.userId) return null;
        return pickSelect(found, select);
      },
      async create({ data, select }) {
        const now = new Date().toISOString();
        const form = {
          id: randomUUID(),
          userId: data.userId,
          name: data.name,
          description: data.description ?? null,
          active: data.active ?? true,
          _submissionCount: 0,
          createdAt: now,
          updatedAt: now,
        };
        forms.set(form.id, form);
        return pickSelect(form, select);
      },
      async update({ where, data, select }) {
        const existing = forms.get(where.id);
        const updated = { ...existing, ...data, updatedAt: new Date().toISOString() };
        forms.set(where.id, updated);
        return pickSelect(updated, select);
      },
      async delete({ where }) {
        forms.delete(where.id);
      },
    },
    apiKey: {
      async findMany({ where, select }) {
        return [...apiKeys.values()]
          .filter((k) => k.userId === where.userId)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .map((k) => pickSelect(k, select));
      },
      async findFirst({ where, select }) {
        const found = apiKeys.get(where.id);
        if (!found || found.userId !== where.userId) return null;
        return pickSelect(found, select);
      },
      async create({ data, select }) {
        const now = new Date().toISOString();
        const key = {
          id: randomUUID(),
          userId: data.userId,
          name: data.name,
          prefix: data.prefix,
          keyHash: data.keyHash,
          revokedAt: null,
          createdAt: now,
          updatedAt: now,
        };
        apiKeys.set(key.id, key);
        return pickSelect(key, select);
      },
      async update({ where, data, select }) {
        const existing = apiKeys.get(where.id);
        const updated = {
          ...existing,
          ...data,
          revokedAt: data.revokedAt instanceof Date ? data.revokedAt.toISOString() : data.revokedAt,
          updatedAt: new Date().toISOString(),
        };
        apiKeys.set(where.id, updated);
        return pickSelect(updated, select);
      },
      async delete({ where }) {
        apiKeys.delete(where.id);
      },
    },
  };
}

async function withServer(app, run) {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  try {
    await run(baseUrl);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

async function registerUser(baseUrl, email, name) {
  const res = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, name, password: 'StrongPassword123' }),
  });
  assert.equal(res.status, 201);
  return res.headers.get('set-cookie').split(';')[0];
}

test('forms CRUD enforces auth, validation, UUID checks, and user isolation', async () => {
  const db = createFakeDb();
  const app = createApp({ db, jwtSecret: TEST_SECRET, cookieSecure: false });

  await withServer(app, async (baseUrl) => {
    // Unauthenticated rejected
    assert.equal((await fetch(`${baseUrl}/api/forms`)).status, 401);

    const cookieA = await registerUser(baseUrl, 'a@example.com', 'User A');
    const cookieB = await registerUser(baseUrl, 'b@example.com', 'User B');

    // Validation error
    const badCreate = await fetch(`${baseUrl}/api/forms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ name: '   ' }),
    });
    assert.equal(badCreate.status, 400);

    // Create form for User A
    const createRes = await fetch(`${baseUrl}/api/forms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ name: 'Contact Us', description: 'Main site form' }),
    });
    assert.equal(createRes.status, 201);
    const { form } = await createRes.json();
    assert.equal(form.name, 'Contact Us');
    assert.equal(form.description, 'Main site form');
    assert.equal(form.active, true);
    assert.equal(form.submissionCount, 0);

    // Invalid UUID returns 400
    assert.equal((await fetch(`${baseUrl}/api/forms/not-a-uuid`, { headers: { Cookie: cookieA } })).status, 400);

    // List forms for User A returns 1, User B returns 0
    const listA = await (await fetch(`${baseUrl}/api/forms`, { headers: { Cookie: cookieA } })).json();
    const listB = await (await fetch(`${baseUrl}/api/forms`, { headers: { Cookie: cookieB } })).json();
    assert.equal(listA.forms.length, 1);
    assert.equal(listB.forms.length, 0);

    // User B cannot view, edit, or delete User A's form
    assert.equal((await fetch(`${baseUrl}/api/forms/${form.id}`, { headers: { Cookie: cookieB } })).status, 404);
    assert.equal((await fetch(`${baseUrl}/api/forms/${form.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookieB },
      body: JSON.stringify({ active: false }),
    })).status, 404);
    assert.equal((await fetch(`${baseUrl}/api/forms/${form.id}`, {
      method: 'DELETE',
      headers: { Cookie: cookieB },
    })).status, 404);

    // User A updates and deactivates form
    const updateRes = await fetch(`${baseUrl}/api/forms/${form.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ name: 'Support Form', active: false }),
    });
    assert.equal(updateRes.status, 200);
    const { form: updated } = await updateRes.json();
    assert.equal(updated.name, 'Support Form');
    assert.equal(updated.description, 'Main site form');
    assert.equal(updated.active, false);

    // Empty PATCH rejected
    assert.equal((await fetch(`${baseUrl}/api/forms/${form.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({}),
    })).status, 400);

    // User A deletes form
    assert.equal((await fetch(`${baseUrl}/api/forms/${form.id}`, {
      method: 'DELETE',
      headers: { Cookie: cookieA },
    })).status, 200);
    const afterDelete = await (await fetch(`${baseUrl}/api/forms`, { headers: { Cookie: cookieA } })).json();
    assert.equal(afterDelete.forms.length, 0);
  });
});

test('API keys store only hashes, show plaintext once, revoke, delete, and isolate users', async () => {
  const db = createFakeDb();
  const app = createApp({ db, jwtSecret: TEST_SECRET, cookieSecure: false });

  await withServer(app, async (baseUrl) => {
    assert.equal((await fetch(`${baseUrl}/api/api-keys`)).status, 401);

    const cookieA = await registerUser(baseUrl, 'owner@example.com', 'Owner');
    const cookieB = await registerUser(baseUrl, 'other@example.com', 'Other');

    // Create API key
    const createRes = await fetch(`${baseUrl}/api/api-keys`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ name: 'Marketing Site' }),
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    assert.ok(created.key.startsWith('cf_live_'));
    assert.equal(created.apiKey.prefix, created.key.slice(0, 16));
    assert.equal(created.apiKey.keyHash, undefined);
    assert.equal(created.apiKey.revokedAt, null);

    // Stored record has SHA-256 hash, never raw key
    const stored = db._apiKeys.get(created.apiKey.id);
    assert.equal(stored.keyHash, hashApiKey(created.key));
    assert.notEqual(stored.keyHash, created.key);

    // GET never returns plaintext key or hash
    const listRes = await fetch(`${baseUrl}/api/api-keys`, { headers: { Cookie: cookieA } });
    const listBody = await listRes.json();
    assert.equal(listBody.apiKeys.length, 1);
    assert.equal(listBody.apiKeys[0].key, undefined);
    assert.equal(listBody.apiKeys[0].keyHash, undefined);

    // User B cannot revoke or delete User A's key
    assert.equal((await fetch(`${baseUrl}/api/api-keys/${created.apiKey.id}/revoke`, {
      method: 'PATCH',
      headers: { Cookie: cookieB },
    })).status, 404);
    assert.equal((await fetch(`${baseUrl}/api/api-keys/${created.apiKey.id}`, {
      method: 'DELETE',
      headers: { Cookie: cookieB },
    })).status, 404);

    // Revoke key
    const revokeRes = await fetch(`${baseUrl}/api/api-keys/${created.apiKey.id}/revoke`, {
      method: 'PATCH',
      headers: { Cookie: cookieA },
    });
    assert.equal(revokeRes.status, 200);
    const revokedBody = await revokeRes.json();
    assert.ok(revokedBody.apiKey.revokedAt);

    // Delete key
    assert.equal((await fetch(`${baseUrl}/api/api-keys/${created.apiKey.id}`, {
      method: 'DELETE',
      headers: { Cookie: cookieA },
    })).status, 200);
    const finalList = await (await fetch(`${baseUrl}/api/api-keys`, { headers: { Cookie: cookieA } })).json();
    assert.equal(finalList.apiKeys.length, 0);
  });
});
