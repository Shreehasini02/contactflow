import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createApp } from '../src/app.js';
import { validateRedirectUrl } from '../src/validation.js';

const TEST_SECRET = 'spam-redirect-test-secret-32-chars-min';

function createFakeDb() {
  const users = new Map();
  const forms = new Map();
  const submissions = new Map();

  return {
    _submissions: submissions,
    user: {
      async findUnique({ where }) {
        return where.id
          ? users.get(where.id) ?? null
          : [...users.values()].find((u) => u.email === where.email) ?? null;
      },
      async create({ data }) {
        const now = new Date().toISOString();
        const user = { id: randomUUID(), ...data, name: data.name ?? null, createdAt: now, updatedAt: now };
        users.set(user.id, user);
        return user;
      },
    },
    form: {
      async findUnique({ where }) {
        return forms.get(where.id) ?? null;
      },
      async create({ data }) {
        const now = new Date().toISOString();
        const form = { id: randomUUID(), ...data, description: null, active: true, createdAt: now, updatedAt: now };
        forms.set(form.id, form);
        return form;
      },
    },
    submission: {
      async create({ data }) {
        const now = new Date().toISOString();
        const sub = { id: randomUUID(), ...data, createdAt: now, updatedAt: now };
        submissions.set(sub.id, sub);
        return sub;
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

test('validateRedirectUrl allows safe relative and http(s) URLs and rejects unsafe schemes', () => {
  assert.equal(validateRedirectUrl('/thank-you'), '/thank-you');
  assert.equal(validateRedirectUrl('https://example.com/thanks'), 'https://example.com/thanks');
  assert.equal(validateRedirectUrl('http://localhost:5173/done'), 'http://localhost:5173/done');
  assert.equal(validateRedirectUrl('javascript:alert(1)'), null);
  assert.equal(validateRedirectUrl('//evil.example/phish'), null);
  assert.equal(validateRedirectUrl('data:text/html,hi'), null);
});

test('honeypot _gotcha discards bot submissions, _redirect sends 303, and rate limiter returns 429', async () => {
  const db = createFakeDb();
  const app = createApp({
    db,
    jwtSecret: TEST_SECRET,
    cookieSecure: false,
    submitRateLimit: { max: 4, windowMs: 60_000 },
  });

  await withServer(app, async (baseUrl) => {
    const form = await db.form.create({ data: { userId: randomUUID(), name: 'Landing Form' } });

    // 1. Bot fills _gotcha -> accepted silently, NOT stored in DB
    const spamRes = await fetch(`${baseUrl}/api/submit/${form.id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Bot', message: 'Buy spam', _gotcha: 'filled-by-bot' }),
    });
    assert.equal(spamRes.status, 200);
    assert.equal(db._submissions.size, 0);

    // 2. Real HTML form with _redirect -> saved WITHOUT internal fields, returns 303 redirect
    const redirectRes = await fetch(`${baseUrl}/api/submit/${form.id}`, {
      method: 'POST',
      redirect: 'manual',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'text/html',
      },
      body: 'name=Ada&email=ada%40example.com&_gotcha=&_redirect=%2Fthank-you',
    });
    assert.equal(redirectRes.status, 303);
    assert.equal(redirectRes.headers.get('location'), '/thank-you');
    assert.equal(db._submissions.size, 1);
    const saved = [...db._submissions.values()][0];
    assert.equal(saved.data._gotcha, undefined);
    assert.equal(saved.data._redirect, undefined);
    assert.equal(saved.data.name, 'Ada');

    // 3. Unsafe _redirect is ignored safely (still saves submission, no redirect)
    const unsafeRes = await fetch(`${baseUrl}/api/submit/${form.id}`, {
      method: 'POST',
      redirect: 'manual',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'text/html',
      },
      body: 'name=Safe&_redirect=javascript%3Aalert(1)',
    });
    assert.equal(unsafeRes.status, 201);
    assert.equal(unsafeRes.headers.get('location'), null);

    // 4. Consume remaining rate limit slot (max: 4)
    const ok4 = await fetch(`${baseUrl}/api/submit/${form.id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Fourth' }),
    });
    assert.equal(ok4.status, 201);

    // 5. Next request hits 429 RATE_LIMITED
    const limited = await fetch(`${baseUrl}/api/submit/${form.id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Too fast' }),
    });
    assert.equal(limited.status, 429);
    const limitedBody = await limited.json();
    assert.equal(limitedBody.error.code, 'RATE_LIMITED');
    assert.ok(limited.headers.get('retry-after'));
  });
});
