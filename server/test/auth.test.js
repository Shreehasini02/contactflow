import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createApp } from '../src/app.js';
import {
  hashPassword,
  parseCookies,
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from '../src/auth.js';

const TEST_SECRET = 'unit-test-secret-at-least-32-characters-long';

function createFakeDb() {
  const users = new Map();

  function pickSelect(record, select) {
    if (!select) return { ...record };
    const picked = {};
    for (const [key, enabled] of Object.entries(select)) {
      if (enabled) picked[key] = record[key];
    }
    return picked;
  }

  return {
    user: {
      async findUnique({ where, select }) {
        let found = null;
        if (where.id) {
          found = users.get(where.id) ?? null;
        } else if (where.email) {
          for (const candidate of users.values()) {
            if (candidate.email === where.email) {
              found = candidate;
              break;
            }
          }
        }
        return found ? pickSelect(found, select) : null;
      },
      async create({ data, select }) {
        for (const candidate of users.values()) {
          if (candidate.email === data.email) {
            const error = new Error('Unique constraint failed');
            error.code = 'P2002';
            error.meta = { target: ['email'] };
            throw error;
          }
        }
        const now = new Date().toISOString();
        const user = {
          id: randomUUID(),
          email: data.email,
          name: data.name ?? null,
          passwordHash: data.passwordHash,
          createdAt: now,
          updatedAt: now,
        };
        users.set(user.id, user);
        return pickSelect(user, select);
      },
      async update({ where, data, select }) {
        const existing = users.get(where.id);
        if (!existing) {
          const error = new Error('Record not found');
          error.code = 'P2025';
          throw error;
        }
        const updated = {
          ...existing,
          ...data,
          updatedAt: new Date().toISOString(),
        };
        users.set(where.id, updated);
        return pickSelect(updated, select);
      },
    },
  };
}

async function withServer(appInstance, run) {
  const server = appInstance.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  try {
    await run(baseUrl);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

function extractCookiePair(setCookieHeader) {
  assert.ok(setCookieHeader, 'Expected Set-Cookie header');
  return setCookieHeader.split(';')[0];
}

test('hashPassword and verifyPassword round-trip securely', async () => {
  const hash = await hashPassword('CorrectHorseBattery9!');
  assert.ok(hash.startsWith('scrypt:'));
  assert.equal(await verifyPassword('CorrectHorseBattery9!', hash), true);
  assert.equal(await verifyPassword('WrongPassword', hash), false);
  assert.equal(await verifyPassword('CorrectHorseBattery9!', 'malformed'), false);
});

test('signSessionToken and verifySessionToken reject tampering and expiry', () => {
  const token = signSessionToken({ sub: 'user-1', email: 'a@example.com' }, TEST_SECRET, 60);
  const payload = verifySessionToken(token, TEST_SECRET);
  assert.equal(payload.sub, 'user-1');
  assert.equal(payload.email, 'a@example.com');

  assert.equal(verifySessionToken(`${token}x`, TEST_SECRET), null);
  assert.equal(verifySessionToken(token, 'another-secret-that-does-not-match'), null);

  const expired = signSessionToken({ sub: 'user-1', email: 'a@example.com' }, TEST_SECRET, -10);
  assert.equal(verifySessionToken(expired, TEST_SECRET), null);
});

test('parseCookies decodes cookie header values', () => {
  const cookies = parseCookies(`${SESSION_COOKIE_NAME}=abc.def.ghi; theme=light`);
  assert.equal(cookies[SESSION_COOKIE_NAME], 'abc.def.ghi');
  assert.equal(cookies.theme, 'light');
});

test('register, me, profile update, logout, and login flow', async () => {
  const db = createFakeDb();
  const app = createApp({ db, jwtSecret: TEST_SECRET, cookieSecure: false });

  await withServer(app, async (baseUrl) => {
    // Register
    const registerRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: '  Ada Lovelace  ',
        email: '  ADA@Example.COM  ',
        password: 'StrongPassword123',
      }),
    });
    assert.equal(registerRes.status, 201);
    const setCookie = registerRes.headers.get('set-cookie');
    assert.ok(setCookie.includes('HttpOnly'));
    assert.ok(setCookie.includes('SameSite=Lax'));
    const cookie = extractCookiePair(setCookie);

    const registerBody = await registerRes.json();
    assert.equal(registerBody.user.email, 'ada@example.com');
    assert.equal(registerBody.user.name, 'Ada Lovelace');
    assert.equal(registerBody.user.passwordHash, undefined);

    // Duplicate email rejected with 409
    const duplicateRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Ada Two',
        email: 'ada@example.com',
        password: 'StrongPassword123',
      }),
    });
    assert.equal(duplicateRes.status, 409);
    const duplicateBody = await duplicateRes.json();
    assert.equal(duplicateBody.error.code, 'EMAIL_EXISTS');

    // /me without cookie fails with 401
    const unauthMe = await fetch(`${baseUrl}/api/auth/me`);
    assert.equal(unauthMe.status, 401);

    // /me with cookie returns profile without passwordHash
    const authMe = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: cookie },
    });
    assert.equal(authMe.status, 200);
    const meBody = await authMe.json();
    assert.equal(meBody.user.email, 'ada@example.com');
    assert.equal(meBody.user.passwordHash, undefined);

    // Profile update persists name
    const patchRes = await fetch(`${baseUrl}/api/account/profile`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ name: 'Ada King' }),
    });
    assert.equal(patchRes.status, 200);
    const patchBody = await patchRes.json();
    assert.equal(patchBody.user.name, 'Ada King');

    // Profile update rejects empty name
    const badPatch = await fetch(`${baseUrl}/api/account/profile`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ name: '   ' }),
    });
    assert.equal(badPatch.status, 400);

    // Logout clears cookie
    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, { method: 'POST' });
    assert.equal(logoutRes.status, 200);
    const clearedCookie = logoutRes.headers.get('set-cookie');
    assert.ok(clearedCookie.includes(`${SESSION_COOKIE_NAME}=;`));

    // Wrong password returns generic 401
    const wrongLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'ada@example.com', password: 'WrongPassword' }),
    });
    assert.equal(wrongLogin.status, 401);
    const wrongBody = await wrongLogin.json();
    assert.equal(wrongBody.error.message, 'Invalid email or password.');

    // Unknown email returns same generic 401
    const missingLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'missing@example.com', password: 'WrongPassword' }),
    });
    assert.equal(missingLogin.status, 401);
    const missingBody = await missingLogin.json();
    assert.equal(missingBody.error.message, 'Invalid email or password.');

    // Valid login succeeds and returns updated name
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'ada@example.com', password: 'StrongPassword123' }),
    });
    assert.equal(loginRes.status, 200);
    const loginBody = await loginRes.json();
    assert.equal(loginBody.user.name, 'Ada King');
    assert.equal(loginBody.user.passwordHash, undefined);
  });
});

test('validation, malformed JSON, unknown API routes, and missing JWT_SECRET return structured JSON errors', async () => {
  const db = createFakeDb();
  const app = createApp({ db, jwtSecret: TEST_SECRET, cookieSecure: false });

  await withServer(app, async (baseUrl) => {
    // Registration validation
    const invalidRegister = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'not-an-email', password: 'short' }),
    });
    assert.equal(invalidRegister.status, 400);
    const invalidBody = await invalidRegister.json();
    assert.equal(invalidBody.error.code, 'VALIDATION_ERROR');
    assert.ok(invalidBody.error.details.email);
    assert.ok(invalidBody.error.details.password);

    // Invalid JSON body
    const badJson = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{bad json',
    });
    assert.equal(badJson.status, 400);
    const badJsonBody = await badJson.json();
    assert.equal(badJsonBody.error.code, 'INVALID_JSON');

    // Unknown API route
    const notFound = await fetch(`${baseUrl}/api/does-not-exist`);
    assert.equal(notFound.status, 404);
    const notFoundBody = await notFound.json();
    assert.equal(notFoundBody.error.code, 'NOT_FOUND');

    // Tampered session cookie rejected
    const badCookie = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: `${SESSION_COOKIE_NAME}=invalid.token.value` },
    });
    assert.equal(badCookie.status, 401);
  });

  // Short JWT secret returns 500 SERVER_CONFIG_ERROR
  const misconfiguredApp = createApp({ db, jwtSecret: 'short', cookieSecure: false });
  await withServer(misconfiguredApp, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'a@example.com', password: 'StrongPassword123' }),
    });
    assert.equal(res.status, 500);
    const body = await res.json();
    assert.equal(body.error.code, 'SERVER_CONFIG_ERROR');
  });
});
