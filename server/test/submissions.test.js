import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createApp } from '../src/app.js';
import { buildSubmissionsCsv, escapeCsvCell } from '../src/submissions.js';

const TEST_SECRET = 'submissions-test-secret-at-least-32-chars';

function pickSelect(record, select, db) {
  if (!select) return { ...record };
  const picked = {};
  for (const [key, enabled] of Object.entries(select)) {
    if (key === '_count') {
      const count = [...db._submissions.values()].filter((s) => s.formId === record.id).length;
      picked._count = { submissions: count };
    } else if (key === 'form' && enabled?.select) {
      const form = db._forms.get(record.formId);
      picked.form = form ? pickSelect(form, enabled.select, db) : null;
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
  const submissions = new Map();

  const db = {
    _forms: forms,
    _submissions: submissions,
    user: {
      async findUnique({ where, select }) {
        const found = where.id
          ? users.get(where.id)
          : [...users.values()].find((u) => u.email === where.email);
        return found ? pickSelect(found, select, db) : null;
      },
      async create({ data, select }) {
        const now = new Date().toISOString();
        const user = { id: randomUUID(), ...data, name: data.name ?? null, createdAt: now, updatedAt: now };
        users.set(user.id, user);
        return pickSelect(user, select, db);
      },
    },
    form: {
      async findUnique({ where, select }) {
        const found = forms.get(where.id);
        return found ? pickSelect(found, select, db) : null;
      },
      async findFirst({ where, select }) {
        const found = forms.get(where.id);
        if (!found || found.userId !== where.userId) return null;
        return pickSelect(found, select, db);
      },
      async findMany({ where, select }) {
        return [...forms.values()]
          .filter((f) => f.userId === where.userId)
          .map((f) => pickSelect(f, select, db));
      },
      async create({ data, select }) {
        const now = new Date().toISOString();
        const form = {
          id: randomUUID(),
          userId: data.userId,
          name: data.name,
          description: data.description ?? null,
          active: data.active ?? true,
          createdAt: now,
          updatedAt: now,
        };
        forms.set(form.id, form);
        return pickSelect(form, select, db);
      },
      async update({ where, data, select }) {
        const existing = forms.get(where.id);
        const updated = { ...existing, ...data, updatedAt: new Date().toISOString() };
        forms.set(where.id, updated);
        return pickSelect(updated, select, db);
      },
    },
    apiKey: {
      async findUnique({ where, select }) {
        const found = [...apiKeys.values()].find((k) => k.keyHash === where.keyHash);
        return found ? pickSelect(found, select, db) : null;
      },
      async findFirst({ where, select }) {
        const found = apiKeys.get(where.id);
        if (!found || found.userId !== where.userId) return null;
        return pickSelect(found, select, db);
      },
      async create({ data, select }) {
        const now = new Date().toISOString();
        const key = { id: randomUUID(), ...data, revokedAt: null, createdAt: now, updatedAt: now };
        apiKeys.set(key.id, key);
        return pickSelect(key, select, db);
      },
      async update({ where, data, select }) {
        const existing = apiKeys.get(where.id);
        const updated = { ...existing, ...data, updatedAt: new Date().toISOString() };
        apiKeys.set(where.id, updated);
        return pickSelect(updated, select, db);
      },
    },
    submission: {
      async create({ data, select }) {
        const now = new Date().toISOString();
        const submission = {
          id: randomUUID(),
          formId: data.formId,
          data: data.data,
          createdAt: now,
          updatedAt: now,
        };
        submissions.set(submission.id, submission);
        return pickSelect(submission, select, db);
      },
      async findMany({ where, take, skip = 0, select }) {
        let items = [...submissions.values()].filter((s) => {
          const form = forms.get(s.formId);
          if (!form || form.userId !== where.form.userId) return false;
          if (where.formId && s.formId !== where.formId) return false;
          return true;
        });
        items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        if (typeof take === 'number') items = items.slice(skip, skip + take);
        return items.map((s) => pickSelect(s, select, db));
      },
      async count({ where }) {
        return [...submissions.values()].filter((s) => {
          const form = forms.get(s.formId);
          if (!form || form.userId !== where.form.userId) return false;
          if (where.formId && s.formId !== where.formId) return false;
          return true;
        }).length;
      },
      async findFirst({ where, select }) {
        const s = submissions.get(where.id);
        if (!s) return null;
        const form = forms.get(s.formId);
        if (!form || form.userId !== where.form.userId) return null;
        return pickSelect(s, select, db);
      },
      async delete({ where }) {
        submissions.delete(where.id);
      },
    },
  };

  return db;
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
  return res.headers.get('set-cookie').split(';')[0];
}

test('escapeCsvCell and buildSubmissionsCsv escape quotes and neutralize formulas', () => {
  assert.equal(escapeCsvCell('=SUM(A1:A2)'), `"'=SUM(A1:A2)"`);
  assert.equal(escapeCsvCell('Hello "world"'), '"Hello ""world"""');

  const csv = buildSubmissionsCsv([
    {
      id: 'sub-1',
      formName: 'Contact',
      createdAt: '2026-12-25T00:00:00.000Z',
      data: { name: 'Ada', email: 'ada@example.com', message: 'Hi, there', company: 'Babbage Co' },
    },
  ]);
  const lines = csv.split('\r\n');
  assert.equal(lines[0], '"id","form","received","name","email","message","company"');
  assert.equal(lines[1], '"sub-1","Contact","2026-12-25T00:00:00.000Z","Ada","ada@example.com","Hi, there","Babbage Co"');
});

test('public submit endpoint handles JSON, HTML form posts, CORS, API keys, and inactive forms', async () => {
  const db = createFakeDb();
  const app = createApp({ db, jwtSecret: TEST_SECRET, cookieSecure: false });

  await withServer(app, async (baseUrl) => {
    const cookieA = await registerUser(baseUrl, 'a@example.com', 'Owner');
    const cookieB = await registerUser(baseUrl, 'b@example.com', 'Other');

    const { form } = await (await fetch(`${baseUrl}/api/forms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ name: 'Site <Contact>' }),
    })).json();

    const { key: keyA, apiKey: keyARecord } = await (await fetch(`${baseUrl}/api/api-keys`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ name: 'Key A' }),
    })).json();

    const { key: keyB } = await (await fetch(`${baseUrl}/api/api-keys`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieB },
      body: JSON.stringify({ name: 'Key B' }),
    })).json();

    // Public form metadata endpoint returns name/description/active without userId
    const publicMetaRes = await fetch(`${baseUrl}/api/public/forms/${form.id}`);
    assert.equal(publicMetaRes.status, 200);
    const publicMeta = await publicMetaRes.json();
    assert.equal(publicMeta.form.name, 'Site <Contact>');
    assert.equal(publicMeta.form.active, true);
    assert.equal(publicMeta.form.userId, undefined);

    // CORS preflight
    const preflight = await fetch(`${baseUrl}/api/submit/${form.id}`, { method: 'OPTIONS' });
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get('access-control-allow-origin'), '*');

    // Public JSON submission
    const jsonSub = await fetch(`${baseUrl}/api/submit/${form.id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Alice', email: 'alice@example.com', message: 'Hello!' }),
    });
    assert.equal(jsonSub.status, 201);
    assert.equal(jsonSub.headers.get('access-control-allow-origin'), '*');

    // Public HTML URL-encoded submission returns escaped HTML confirmation
    const htmlSub = await fetch(`${baseUrl}/api/submit/${form.id}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'text/html',
      },
      body: 'name=Bob&email=bob%40example.com&message=Form+post',
    });
    assert.equal(htmlSub.status, 201);
    const htmlText = await htmlSub.text();
    assert.ok(htmlText.includes('Site &lt;Contact&gt;'));
    assert.ok(!htmlText.includes('<Contact>'));

    // Valid owner API key accepted
    const withKey = await fetch(`${baseUrl}/api/submit/${form.id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-API-Key': keyA },
      body: JSON.stringify({ name: 'Key User', email: 'key@example.com', message: 'With key' }),
    });
    assert.equal(withKey.status, 201);

    // Other user's API key rejected
    const wrongKey = await fetch(`${baseUrl}/api/submit/${form.id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-API-Key': keyB },
      body: JSON.stringify({ name: 'Bad' }),
    });
    assert.equal(wrongKey.status, 401);

    // Revoked key rejected
    await fetch(`${baseUrl}/api/api-keys/${keyARecord.id}/revoke`, {
      method: 'PATCH',
      headers: { Cookie: cookieA },
    });
    const revokedKey = await fetch(`${baseUrl}/api/submit/${form.id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-API-Key': keyA },
      body: JSON.stringify({ name: 'Revoked' }),
    });
    assert.equal(revokedKey.status, 401);

    // Empty body rejected
    assert.equal((await fetch(`${baseUrl}/api/submit/${form.id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    })).status, 400);

    // Invalid UUID rejected
    assert.equal((await fetch(`${baseUrl}/api/submit/not-a-uuid`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Nope' }),
    })).status, 400);

    // Inactive form rejected with 403
    await fetch(`${baseUrl}/api/forms/${form.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ active: false }),
    });
    assert.equal((await fetch(`${baseUrl}/api/submit/${form.id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Closed' }),
    })).status, 403);
  });
});

test('submissions list, search, CSV export, view, delete, and user isolation', async () => {
  const db = createFakeDb();
  const app = createApp({ db, jwtSecret: TEST_SECRET, cookieSecure: false });

  await withServer(app, async (baseUrl) => {
    assert.equal((await fetch(`${baseUrl}/api/submissions`)).status, 401);

    const cookieA = await registerUser(baseUrl, 'owner@example.com', 'Owner');
    const cookieB = await registerUser(baseUrl, 'other@example.com', 'Other');

    const { form: form1 } = await (await fetch(`${baseUrl}/api/forms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ name: 'Sales' }),
    })).json();
    const { form: form2 } = await (await fetch(`${baseUrl}/api/forms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ name: 'Support' }),
    })).json();

    await fetch(`${baseUrl}/api/submit/${form1.id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Ada', email: 'ada@example.com', message: 'Enterprise pricing' }),
    });
    const { submission: sub2 } = await (await fetch(`${baseUrl}/api/submit/${form2.id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Grace', email: 'grace@example.com', message: 'Login help' }),
    })).json();

    // User A sees 2, User B sees 0
    const allA = await (await fetch(`${baseUrl}/api/submissions`, { headers: { Cookie: cookieA } })).json();
    const allB = await (await fetch(`${baseUrl}/api/submissions`, { headers: { Cookie: cookieB } })).json();
    assert.equal(allA.total, 2);
    assert.equal(allB.total, 0);

    // Search + form filter
    const searched = await (await fetch(`${baseUrl}/api/submissions?search=enterprise`, { headers: { Cookie: cookieA } })).json();
    assert.equal(searched.total, 1);
    assert.equal(searched.submissions[0].name, 'Ada');

    const filtered = await (await fetch(`${baseUrl}/api/submissions?formId=${form2.id}`, { headers: { Cookie: cookieA } })).json();
    assert.equal(filtered.total, 1);
    assert.equal(filtered.submissions[0].name, 'Grace');

    // CSV export
    const csvRes = await fetch(`${baseUrl}/api/submissions/export?formId=${form1.id}`, {
      headers: { Cookie: cookieA },
    });
    assert.equal(csvRes.status, 200);
    assert.ok(csvRes.headers.get('content-type').includes('text/csv'));
    const csvText = await csvRes.text();
    assert.ok(csvText.includes('Enterprise pricing'));
    assert.ok(!csvText.includes('Login help'));

    // User B cannot view or delete User A's submission
    assert.equal((await fetch(`${baseUrl}/api/submissions/${sub2.id}`, { headers: { Cookie: cookieB } })).status, 404);
    assert.equal((await fetch(`${baseUrl}/api/submissions/${sub2.id}`, { method: 'DELETE', headers: { Cookie: cookieB } })).status, 404);

    // User A views and deletes submission
    const detail = await (await fetch(`${baseUrl}/api/submissions/${sub2.id}`, { headers: { Cookie: cookieA } })).json();
    assert.equal(detail.submission.email, 'grace@example.com');

    assert.equal((await fetch(`${baseUrl}/api/submissions/${sub2.id}`, { method: 'DELETE', headers: { Cookie: cookieA } })).status, 200);
    const afterDelete = await (await fetch(`${baseUrl}/api/submissions`, { headers: { Cookie: cookieA } })).json();
    assert.equal(afterDelete.total, 1);
  });
});
