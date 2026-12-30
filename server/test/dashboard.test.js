import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createApp } from '../src/app.js';

const TEST_SECRET = 'dashboard-test-secret-at-least-32-chars';

function pickSelect(record, select, db) {
  if (!select) return { ...record };
  const picked = {};
  for (const [key, enabled] of Object.entries(select)) {
    if (key === 'form' && enabled?.select) {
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
      async create({ data, select }) {
        const now = new Date().toISOString();
        const form = { id: randomUUID(), ...data, description: data.description ?? null, createdAt: now, updatedAt: now };
        forms.set(form.id, form);
        return pickSelect(form, select, db);
      },
      async count({ where }) {
        return [...forms.values()].filter((f) => {
          if (f.userId !== where.userId) return false;
          if (where.active !== undefined && f.active !== where.active) return false;
          return true;
        }).length;
      },
    },
    submission: {
      async count({ where }) {
        return [...submissions.values()].filter((s) => {
          const form = forms.get(s.formId);
          return form && form.userId === where.form.userId;
        }).length;
      },
      async findMany({ where, take, select }) {
        let items = [...submissions.values()].filter((s) => {
          const form = forms.get(s.formId);
          if (!form || form.userId !== where.form.userId) return false;
          if (where.createdAt?.gte && new Date(s.createdAt) < where.createdAt.gte) return false;
          return true;
        });
        items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        if (typeof take === 'number') items = items.slice(0, take);
        return items.map((s) => pickSelect(s, select, db));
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

async function registerUser(baseUrl, email) {
  const res = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, name: email, password: 'StrongPassword123' }),
  });
  return {
    cookie: res.headers.get('set-cookie').split(';')[0],
    user: (await res.json()).user,
  };
}

test('dashboard stats returns live counts, 7-day buckets, top 3 recent, and isolates users', async () => {
  const db = createFakeDb();
  const app = createApp({ db, jwtSecret: TEST_SECRET, cookieSecure: false });

  await withServer(app, async (baseUrl) => {
    assert.equal((await fetch(`${baseUrl}/api/dashboard/stats`)).status, 401);

    const userA = await registerUser(baseUrl, 'dash-a@example.com');
    const userB = await registerUser(baseUrl, 'dash-b@example.com');

    const activeForm = await db.form.create({ data: { userId: userA.user.id, name: 'Active Form', active: true } });
    await db.form.create({ data: { userId: userA.user.id, name: 'Paused Form', active: false } });
    const otherForm = await db.form.create({ data: { userId: userB.user.id, name: 'Other Form', active: true } });

    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    const seed = [
      { formId: activeForm.id, name: 'Recent 1', at: new Date(now - 1000) },
      { formId: activeForm.id, name: 'Recent 2', at: new Date(now - dayMs) },
      { formId: activeForm.id, name: 'Recent 3', at: new Date(now - 2 * dayMs) },
      { formId: activeForm.id, name: 'Old Entry', at: new Date(now - 10 * dayMs) },
      { formId: otherForm.id, name: 'Other User Entry', at: new Date(now - 1000) },
    ];
    for (const item of seed) {
      const id = randomUUID();
      db._submissions.set(id, {
        id,
        formId: item.formId,
        data: { name: item.name, email: `${item.name.toLowerCase().replaceAll(' ', '')}@example.com` },
        createdAt: item.at.toISOString(),
        updatedAt: item.at.toISOString(),
      });
    }

    const res = await fetch(`${baseUrl}/api/dashboard/stats?tzOffsetMinutes=0`, {
      headers: { Cookie: userA.cookie },
    });
    assert.equal(res.status, 200);
    const { stats } = await res.json();

    assert.equal(stats.totalForms, 2);
    assert.equal(stats.activeForms, 1);
    assert.equal(stats.totalSubmissions, 4);
    assert.equal(stats.dailyCounts.length, 7);
    assert.equal(stats.dailyCounts.reduce((sum, d) => sum + d.count, 0), 3); // excludes 10-day-old entry
    assert.equal(stats.recentSubmissions.length, 3);
    assert.equal(stats.recentSubmissions[0].name, 'Recent 1');
    assert.equal(stats.recentSubmissions[2].name, 'Recent 3');
  });
});
