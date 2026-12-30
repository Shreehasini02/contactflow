import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';
import { createApp } from '../src/app.js';
import { createAttachmentStorage } from '../src/storage.js';
import { createRealtimeHub } from '../src/realtime.js';
import { isDomainAllowed, normalizeAllowedDomains, verifyCaptchaToken } from '../src/security.js';
import { formatWebhookPayload } from '../src/webhooks.js';

const TEST_SECRET = 'enterprise-features-test-secret-32-chars';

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
    } else if (key === 'user' && enabled?.select) {
      const user = db._users.get(record.userId);
      picked.user = user ? pickSelect(user, enabled.select, db) : null;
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
    _users: users,
    _forms: forms,
    _apiKeys: apiKeys,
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
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .map((f) => pickSelect(f, select, db));
      },
      async count({ where }) {
        return [...forms.values()].filter((f) => {
          if (f.userId !== where.userId) return false;
          if (where.active !== undefined && f.active !== where.active) return false;
          return true;
        }).length;
      },
      async create({ data, select }) {
        const now = new Date().toISOString();
        const form = {
          id: randomUUID(),
          userId: data.userId,
          name: data.name,
          description: data.description ?? null,
          notificationEmail: data.notificationEmail ?? null,
          honeypotEnabled: data.honeypotEnabled ?? true,
          captchaProvider: data.captchaProvider ?? null,
          captchaSecret: data.captchaSecret ?? null,
          allowedDomains: data.allowedDomains ?? [],
          rateLimitMax: data.rateLimitMax ?? null,
          autoResponderEnabled: data.autoResponderEnabled ?? false,
          autoResponderSubject: data.autoResponderSubject ?? null,
          autoResponderMessage: data.autoResponderMessage ?? null,
          webhookUrl: data.webhookUrl ?? null,
          redirectUrl: data.redirectUrl ?? null,
          allowAttachments: data.allowAttachments ?? false,
          spamCount: 0,
          active: data.active ?? true,
          createdAt: now,
          updatedAt: now,
        };
        forms.set(form.id, form);
        return pickSelect(form, select, db);
      },
      async update({ where, data, select }) {
        const existing = forms.get(where.id);
        const updated = { ...existing, updatedAt: new Date().toISOString() };
        for (const [key, value] of Object.entries(data)) {
          if (key === 'spamCount' && value && typeof value === 'object' && 'increment' in value) {
            updated.spamCount = (existing.spamCount ?? 0) + value.increment;
          } else {
            updated[key] = value;
          }
        }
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
      async findMany({ where, select }) {
        return [...apiKeys.values()]
          .filter((k) => k.userId === where.userId)
          .map((k) => pickSelect(k, select, db));
      },
      async create({ data, select }) {
        const now = new Date().toISOString();
        const key = {
          id: randomUUID(),
          userId: data.userId,
          name: data.name,
          environment: data.environment ?? 'production',
          allowedDomains: data.allowedDomains ?? [],
          prefix: data.prefix,
          keyHash: data.keyHash,
          revokedAt: null,
          createdAt: now,
          updatedAt: now,
        };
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
          attachments: data.attachments ?? null,
          isSpam: data.isSpam ?? false,
          latencyMs: data.latencyMs ?? null,
          createdAt: now,
          updatedAt: now,
        };
        submissions.set(submission.id, submission);
        return pickSelect(submission, select, db);
      },
      async findFirst({ where, select }) {
        const s = submissions.get(where.id);
        if (!s) return null;
        const form = forms.get(s.formId);
        if (!form || form.userId !== where.form.userId) return null;
        return pickSelect(s, select, db);
      },
      async findMany({ where, take, skip = 0, select }) {
        let items = [...submissions.values()].filter((s) => {
          const form = forms.get(s.formId);
          if (!form || form.userId !== where.form.userId) return false;
          if (where.formId && s.formId !== where.formId) return false;
          if (where.createdAt?.gte && new Date(s.createdAt) < where.createdAt.gte) return false;
          if (where.createdAt?.lte && new Date(s.createdAt) > where.createdAt.lte) return false;
          return true;
        });
        items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        if (typeof take === 'number') items = items.slice(skip, skip + take);
        return items.map((s) => pickSelect(s, select, db));
      },
      async count({ where }) {
        return [...submissions.values()].filter((s) => {
          const form = forms.get(s.formId);
          if (!form || form.userId !== where.form.userId) return false;
          if (where.formId && s.formId !== where.formId) return false;
          if (where.createdAt?.gte && new Date(s.createdAt) < where.createdAt.gte) return false;
          if (where.createdAt?.lte && new Date(s.createdAt) > where.createdAt.lte) return false;
          return true;
        }).length;
      },
      async aggregate({ where }) {
        const items = [...submissions.values()].filter((s) => {
          const form = forms.get(s.formId);
          return form && form.userId === where.form.userId && typeof s.latencyMs === 'number';
        });
        if (!items.length) return { _avg: { latencyMs: null } };
        const avg = items.reduce((sum, s) => sum + s.latencyMs, 0) / items.length;
        return { _avg: { latencyMs: avg } };
      },
    },
  };

  return db;
}

async function withServer(app, { realtime } = {}, run) {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  if (realtime) {
    realtime.attachToServer(server, { getJwtSecret: () => TEST_SECRET });
  }
  const port = server.address().port;
  try {
    await run(`http://127.0.0.1:${port}`, `ws://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

async function registerUser(baseUrl, email) {
  const res = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, name: 'Tester', password: 'StrongPassword123' }),
  });
  return res.headers.get('set-cookie').split(';')[0];
}

test('domain normalization, wildcard matching, CAPTCHA verification, and webhook formatting', async () => {
  assert.deepEqual(
    normalizeAllowedDomains('https://Example.com/contact, *.mydomain.org, localhost:5173'),
    ['example.com', '*.mydomain.org', 'localhost:5173'],
  );
  assert.equal(isDomainAllowed('app.mydomain.org', ['*.mydomain.org']), true);
  assert.equal(isDomainAllowed('evil.com', ['*.mydomain.org']), false);

  const captchaOk = await verifyCaptchaToken({
    provider: 'turnstile',
    secret: 'secret',
    token: 'tok',
    fetchImpl: async () => ({ ok: true, json: async () => ({ success: true }) }),
  });
  assert.equal(captchaOk.ok, true);

  const discordPayload = formatWebhookPayload({
    webhookUrl: 'https://discord.com/api/webhooks/123/abc',
    formId: 'f1',
    formName: 'Support',
    submissionId: 's1',
    data: { name: 'Ada', message: 'Hi' },
    createdAt: '2026-12-30T00:00:00.000Z',
  });
  assert.ok(Array.isArray(discordPayload.embeds));
  assert.equal(discordPayload.embeds[0].title, 'Support');

  const slackPayload = formatWebhookPayload({
    webhookUrl: 'https://hooks.slack.com/services/T00/B00/XXX',
    formId: 'f1',
    formName: 'Support',
    submissionId: 's1',
    data: { name: 'Ada' },
    createdAt: '2026-12-30T00:00:00.000Z',
  });
  assert.ok(slackPayload.text.includes('*name:* Ada'));
});

test('security, notifications, webhooks, attachments, key rotation, date export, analytics, and WebSockets', async () => {
  const db = createFakeDb();
  const tempUploads = await mkdtemp(path.join(os.tmpdir(), 'cf-uploads-'));
  const sentEmails = [];
  const autoReplies = [];
  const webhookCalls = [];
  const realtime = createRealtimeHub();

  const mailer = {
    isConfigured: () => true,
    async sendSubmissionNotification(args) {
      sentEmails.push(args);
    },
    async sendAutoResponder(args) {
      autoReplies.push(args);
    },
  };

  const storage = createAttachmentStorage({ env: {}, localDir: tempUploads });
  const app = createApp({
    db,
    jwtSecret: TEST_SECRET,
    cookieSecure: false,
    mailer,
    storage,
    realtime,
    captchaVerifier: async ({ token }) => (token === 'valid-captcha' ? { ok: true } : { ok: false, reason: 'CAPTCHA_INVALID' }),
    webhookDeliverer: async (args) => {
      webhookCalls.push(args);
      return { delivered: true };
    },
  });

  try {
    await withServer(app, { realtime }, async (baseUrl, wsBaseUrl) => {
      const cookie = await registerUser(baseUrl, 'owner@example.com');

      // 1. Key scoping + rotation
      const keyRes = await fetch(`${baseUrl}/api/api-keys`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          name: 'Dev Key',
          environment: 'development',
          allowedDomains: ['app.example.com'],
        }),
      });
      assert.equal(keyRes.status, 201);
      const { apiKey, key: devKey } = await keyRes.json();
      assert.ok(devKey.startsWith('cf_dev_'));
      assert.equal(apiKey.environment, 'development');
      assert.deepEqual(apiKey.allowedDomains, ['app.example.com']);

      const rotateRes = await fetch(`${baseUrl}/api/api-keys/${apiKey.id}/rotate`, {
        method: 'POST',
        headers: { Cookie: cookie },
      });
      assert.equal(rotateRes.status, 200);
      const { key: rotatedKey } = await rotateRes.json();
      assert.ok(rotatedKey.startsWith('cf_dev_'));
      assert.notEqual(rotatedKey, devKey);

      // 2. Create form with security, auto-responder, webhook, redirect, and attachments
      const formRes = await fetch(`${baseUrl}/api/forms`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          name: 'Enterprise Contact',
          notificationEmail: 'alerts@example.com',
          honeypotEnabled: true,
          captchaProvider: 'turnstile',
          captchaSecret: 'turnstile-secret',
          allowedDomains: ['app.example.com'],
          rateLimitMax: 3,
          autoResponderEnabled: true,
          autoResponderSubject: 'Got your message!',
          autoResponderMessage: 'We will reply shortly.',
          webhookUrl: 'https://hooks.slack.com/services/T00/B00/XXX',
          redirectUrl: '/thank-you',
          allowAttachments: true,
        }),
      });
      assert.equal(formRes.status, 201);
      const { form } = await formRes.json();
      assert.equal(form.hasCaptchaSecret, true);
      assert.equal(form.captchaSecret, undefined);

      // 3. Connect authenticated WebSocket client
      const ws = new WebSocket(`${wsBaseUrl}/ws`, { headers: { Cookie: cookie } });
      const wsMessages = [];
      await new Promise((resolve, reject) => {
        ws.once('error', reject);
        ws.on('message', (raw) => {
          const msg = JSON.parse(raw.toString());
          wsMessages.push(msg);
          if (msg.type === 'connected') resolve();
        });
      });

      // 4. Domain whitelist blocks non-whitelisted origin
      const blockedOrigin = await fetch(`${baseUrl}/api/submit/${form.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example.com' },
        body: JSON.stringify({ name: 'Hacker', _captcha: 'valid-captcha' }),
      });
      assert.equal(blockedOrigin.status, 403);

      // 5. Invalid CAPTCHA rejected & increments spamCount
      const badCaptcha = await fetch(`${baseUrl}/api/submit/${form.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://app.example.com' },
        body: JSON.stringify({ name: 'Bot', _captcha: 'wrong' }),
      });
      assert.equal(badCaptcha.status, 400);

      // 6. Multipart submission with attachment triggers email, auto-responder, webhook, and WebSocket push
      const multipart = new FormData();
      multipart.append('name', 'Ada Lovelace');
      multipart.append('email', 'ada@example.com');
      multipart.append('message', 'Attached resume');
      multipart.append('_captcha', 'valid-captcha');
      multipart.append('resume', new Blob(['PDF content'], { type: 'application/pdf' }), 'resume.pdf');

      const okSubmit = await fetch(`${baseUrl}/api/submit/${form.id}`, {
        method: 'POST',
        headers: { Origin: 'https://app.example.com', 'X-API-Key': rotatedKey },
        body: multipart,
      });
      assert.equal(okSubmit.status, 201);
      const okBody = await okSubmit.json();
      assert.equal(okBody.submission.attachments.length, 1);
      assert.equal(okBody.submission.attachments[0].filename, 'resume.pdf');

      assert.equal(sentEmails.length, 1);
      assert.equal(sentEmails[0].recipientEmail, 'alerts@example.com');
      assert.equal(autoReplies.length, 1);
      assert.equal(autoReplies[0].senderEmail, 'ada@example.com');
      assert.equal(webhookCalls.length, 1);

      // Wait briefly for WebSocket broadcast
      await new Promise((resolve) => setTimeout(resolve, 40));
      assert.ok(wsMessages.some((m) => m.type === 'submission.created' && m.submission.id === okBody.submission.id));
      ws.close();

      // 7. Attachment download endpoint serves uploaded file
      const downloadRes = await fetch(`${baseUrl}/api/submissions/${okBody.submission.id}/attachments/0`, {
        headers: { Cookie: cookie },
      });
      assert.equal(downloadRes.status, 200);
      assert.equal(await downloadRes.text(), 'PDF content');

      // 8. Per-form rate limit (max 2 -> 3rd submission blocked with 429)
      const secondOk = await fetch(`${baseUrl}/api/submit/${form.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://app.example.com' },
        body: JSON.stringify({ name: 'Second', _captcha: 'valid-captcha' }),
      });
      assert.equal(secondOk.status, 201);

      const thirdLimited = await fetch(`${baseUrl}/api/submit/${form.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://app.example.com' },
        body: JSON.stringify({ name: 'Third', _captcha: 'valid-captcha' }),
      });
      assert.equal(thirdLimited.status, 429);

      // 9. Date-range filter + JSON export
      const today = new Date().toISOString().slice(0, 10);
      const jsonExport = await fetch(`${baseUrl}/api/submissions/export?format=json&from=${today}&to=${today}`, {
        headers: { Cookie: cookie },
      });
      assert.equal(jsonExport.status, 200);
      const exported = await jsonExport.json();
      assert.equal(exported.length, 2);

      // 10. Funnel & spam analytics
      const statsRes = await fetch(`${baseUrl}/api/dashboard/stats`, { headers: { Cookie: cookie } });
      assert.equal(statsRes.status, 200);
      const { stats } = await statsRes.json();
      assert.equal(stats.totalSubmissions, 2);
      assert.equal(stats.spamBlocked, 1);
      assert.ok(stats.spamRatePercent > 0);
      assert.ok(stats.avgLatencyMs >= 1);
      assert.equal(stats.topForms[0].id, form.id);
    });
  } finally {
    await rm(tempUploads, { recursive: true, force: true });
  }
});
