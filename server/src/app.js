import { existsSync } from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import express from 'express';
import multer from 'multer';
import {
  clearSessionCookie,
  createRequireAuth,
  hashPassword,
  publicUserSelect,
  setSessionCookie,
  signSessionToken,
  toPublicUser,
  verifyPassword,
} from './auth.js';
import {
  generateApiKey,
  hashApiKey,
  publicApiKeySelect,
} from './apiKeys.js';
import {
  buildSubmissionsCsv,
  queryUserSubmissions,
  renderSubmissionHtmlPage,
  toPublicSubmission,
} from './submissions.js';
import { createRateLimiter } from './rateLimit.js';
import { createMailer } from './mailer.js';
import {
  createPerFormRateLimiter,
  extractRequestOriginHost,
  isDomainAllowed,
  verifyCaptchaToken,
} from './security.js';
import { deliverWebhook } from './webhooks.js';
import { createAttachmentStorage } from './storage.js';
import { AppError, errorHandler, notFoundHandler } from './errors.js';
import {
  assertUuid,
  validateApiKeyCreateInput,
  validateFormCreateInput,
  validateFormUpdateInput,
  validateLoginInput,
  validateProfileUpdateInput,
  validateRedirectUrl,
  validateRegisterInput,
  validateSubmissionPayload,
} from './validation.js';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const defaultStaticDir = path.resolve(currentDir, '../../client/dist');

async function loadDefaultDb() {
  const { prisma } = await import('./db.js');
  return prisma;
}

export function createApp({
  db,
  jwtSecret,
  cookieSecure = process.env.NODE_ENV === 'production',
  staticDir = process.env.NODE_ENV === 'production' ? defaultStaticDir : null,
  submitRateLimit = { max: 120, windowMs: 60_000 },
  mailer,
  storage,
  realtime,
  captchaVerifier,
  webhookDeliverer,
} = {}) {
  const app = express();
  const activeMailer = mailer ?? createMailer();
  const activeStorage = storage ?? createAttachmentStorage();
  const activeRealtime = realtime ?? null;
  const activeVerifyCaptcha = captchaVerifier ?? verifyCaptchaToken;
  const activeDeliverWebhook = webhookDeliverer ?? deliverWebhook;
  const checkFormRateLimit = createPerFormRateLimiter();
  const submitLimiter = submitRateLimit ? createRateLimiter(submitRateLimit) : (_req, _res, next) => next();
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 5 },
  });

  function maybeParseMultipart(request, response, next) {
    const contentType = request.get('content-type') || '';
    if (!contentType.toLowerCase().includes('multipart/form-data')) {
      return next();
    }
    return upload.any()(request, response, (err) => {
      if (!err) return next();
      if (err instanceof multer.MulterError) {
        return next(new AppError(400, 'UPLOAD_ERROR', err.message));
      }
      return next(err);
    });
  }
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));

  const getDb = async () => db ?? loadDefaultDb();
  const getJwtSecret = () => {
    const secret = jwtSecret ?? process.env.JWT_SECRET;
    if (typeof secret !== 'string' || secret.length < 16) {
      throw new AppError(
        500,
        'SERVER_CONFIG_ERROR',
        'Authentication secret is not configured properly.',
      );
    }
    return secret;
  };

  const requireAuth = createRequireAuth({ getDb, getJwtSecret });

  app.get('/api/status', (_request, response) => {
    response.json({ service: 'Contact-Flow', status: 'running' });
  });

  app.post('/api/auth/register', async (request, response) => {
    const { name, email, password } = validateRegisterInput(request.body);
    const database = await getDb();

    const existing = await database.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existing) {
      throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists.');
    }

    const passwordHash = await hashPassword(password);
    const user = await database.user.create({
      data: { email, name, passwordHash },
      select: publicUserSelect,
    });

    const token = signSessionToken({ sub: user.id, email: user.email }, getJwtSecret());
    setSessionCookie(response, token, { secure: cookieSecure });

    response.status(201).json({ user: toPublicUser(user) });
  });

  app.post('/api/auth/login', async (request, response) => {
    const { email, password } = validateLoginInput(request.body);
    const database = await getDb();

    const user = await database.user.findUnique({
      where: { email },
      select: { ...publicUserSelect, passwordHash: true },
    });

    const valid = user ? await verifyPassword(password, user.passwordHash) : false;
    if (!user || !valid) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    const token = signSessionToken({ sub: user.id, email: user.email }, getJwtSecret());
    setSessionCookie(response, token, { secure: cookieSecure });

    response.json({ user: toPublicUser(user) });
  });

  app.post('/api/auth/logout', (_request, response) => {
    clearSessionCookie(response, { secure: cookieSecure });
    response.json({ message: 'Logged out.' });
  });

  app.get('/api/auth/me', requireAuth, (request, response) => {
    response.json({ user: request.user });
  });

  app.patch('/api/account/profile', requireAuth, async (request, response) => {
    const { name } = validateProfileUpdateInput(request.body);
    const database = await getDb();

    const updated = await database.user.update({
      where: { id: request.user.id },
      data: { name },
      select: publicUserSelect,
    });

    response.json({ user: toPublicUser(updated) });
  });

  // Forms CRUD (authenticated, scoped to current user)
  const formSelect = {
    id: true,
    name: true,
    description: true,
    notificationEmail: true,
    honeypotEnabled: true,
    captchaProvider: true,
    captchaSecret: true,
    allowedDomains: true,
    rateLimitMax: true,
    autoResponderEnabled: true,
    autoResponderSubject: true,
    autoResponderMessage: true,
    webhookUrl: true,
    redirectUrl: true,
    allowAttachments: true,
    spamCount: true,
    active: true,
    createdAt: true,
    updatedAt: true,
    _count: { select: { submissions: true } },
  };

  function toPublicForm(form) {
    return {
      id: form.id,
      name: form.name,
      description: form.description ?? '',
      notificationEmail: form.notificationEmail ?? '',
      honeypotEnabled: form.honeypotEnabled ?? true,
      captchaProvider: form.captchaProvider ?? null,
      hasCaptchaSecret: Boolean(form.captchaSecret),
      allowedDomains: Array.isArray(form.allowedDomains) ? form.allowedDomains : [],
      rateLimitMax: form.rateLimitMax ?? null,
      autoResponderEnabled: Boolean(form.autoResponderEnabled),
      autoResponderSubject: form.autoResponderSubject ?? '',
      autoResponderMessage: form.autoResponderMessage ?? '',
      webhookUrl: form.webhookUrl ?? '',
      redirectUrl: form.redirectUrl ?? '',
      allowAttachments: Boolean(form.allowAttachments),
      spamCount: form.spamCount ?? 0,
      active: form.active,
      submissionCount: form._count?.submissions ?? 0,
      createdAt: form.createdAt,
      updatedAt: form.updatedAt,
    };
  }

  app.get('/api/forms', requireAuth, async (request, response) => {
    const database = await getDb();
    const forms = await database.form.findMany({
      where: { userId: request.user.id },
      orderBy: { createdAt: 'desc' },
      select: formSelect,
    });
    response.json({
      forms: forms.map(toPublicForm),
      emailDeliveryConfigured: Boolean(activeMailer.isConfigured?.()),
      s3Configured: Boolean(activeStorage.isS3Configured?.()),
    });
  });

  app.post('/api/forms', requireAuth, async (request, response) => {
    const input = validateFormCreateInput(request.body);
    const database = await getDb();
    const form = await database.form.create({
      data: {
        userId: request.user.id,
        ...input,
      },
      select: formSelect,
    });
    response.status(201).json({ form: toPublicForm(form) });
  });

  app.get('/api/forms/:id', requireAuth, async (request, response) => {
    const id = assertUuid(request.params.id, 'Form ID');
    const database = await getDb();
    const form = await database.form.findFirst({
      where: { id, userId: request.user.id },
      select: formSelect,
    });
    if (!form) {
      throw new AppError(404, 'FORM_NOT_FOUND', 'Form not found.');
    }
    response.json({ form: toPublicForm(form) });
  });

  app.patch('/api/forms/:id', requireAuth, async (request, response) => {
    const id = assertUuid(request.params.id, 'Form ID');
    const data = validateFormUpdateInput(request.body);
    const database = await getDb();

    const existing = await database.form.findFirst({
      where: { id, userId: request.user.id },
      select: { id: true },
    });
    if (!existing) {
      throw new AppError(404, 'FORM_NOT_FOUND', 'Form not found.');
    }

    const updated = await database.form.update({
      where: { id: existing.id },
      data,
      select: formSelect,
    });
    response.json({ form: toPublicForm(updated) });
  });

  app.delete('/api/forms/:id', requireAuth, async (request, response) => {
    const id = assertUuid(request.params.id, 'Form ID');
    const database = await getDb();

    const existing = await database.form.findFirst({
      where: { id, userId: request.user.id },
      select: { id: true },
    });
    if (!existing) {
      throw new AppError(404, 'FORM_NOT_FOUND', 'Form not found.');
    }

    await database.form.delete({ where: { id: existing.id } });
    response.json({ message: 'Form deleted.' });
  });

  app.post('/api/forms/:id/test-webhook', requireAuth, async (request, response) => {
    const id = assertUuid(request.params.id, 'Form ID');
    const database = await getDb();

    const form = await database.form.findFirst({
      where: { id, userId: request.user.id },
      select: { id: true, name: true, webhookUrl: true },
    });
    if (!form) {
      throw new AppError(404, 'FORM_NOT_FOUND', 'Form not found.');
    }

    const candidateUrl = typeof request.body?.webhookUrl === 'string' && request.body.webhookUrl.trim()
      ? validateWebhookUrl(request.body.webhookUrl)
      : form.webhookUrl;

    if (!candidateUrl) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Enter a valid http:// or https:// webhook URL first.');
    }

    try {
      await activeDeliverWebhook({
        webhookUrl: candidateUrl,
        formId: form.id,
        formName: form.name,
        submissionId: 'test-webhook-event',
        data: { name: 'Test User', email: request.user.email, message: 'Sample webhook test from Contact-Flow' },
        attachments: [],
        createdAt: new Date().toISOString(),
      });
      response.json({ message: 'Test webhook delivered successfully.' });
    } catch (error) {
      throw new AppError(502, 'WEBHOOK_FAILED', error?.message || 'Could not reach webhook URL.');
    }
  });

  // API key management (authenticated, scoped to current user)
  app.get('/api/api-keys', requireAuth, async (request, response) => {
    const database = await getDb();
    const apiKeys = await database.apiKey.findMany({
      where: { userId: request.user.id },
      orderBy: { createdAt: 'desc' },
      select: publicApiKeySelect,
    });
    response.json({ apiKeys });
  });

  app.post('/api/api-keys', requireAuth, async (request, response) => {
    const { name, environment, allowedDomains } = validateApiKeyCreateInput(request.body);
    const { rawKey, prefix, keyHash } = generateApiKey(environment);
    const database = await getDb();

    const apiKey = await database.apiKey.create({
      data: {
        userId: request.user.id,
        name,
        environment,
        allowedDomains,
        prefix,
        keyHash,
      },
      select: publicApiKeySelect,
    });

    // Return plaintext key once only; only keyHash is stored in PostgreSQL
    response.status(201).json({ apiKey, key: rawKey });
  });

  app.post('/api/api-keys/:id/rotate', requireAuth, async (request, response) => {
    const id = assertUuid(request.params.id, 'API key ID');
    const database = await getDb();

    const existing = await database.apiKey.findFirst({
      where: { id, userId: request.user.id },
      select: { id: true, environment: true },
    });
    if (!existing) {
      throw new AppError(404, 'API_KEY_NOT_FOUND', 'API key not found.');
    }

    const { rawKey, prefix, keyHash } = generateApiKey(existing.environment ?? 'production');
    const updated = await database.apiKey.update({
      where: { id: existing.id },
      data: {
        keyHash,
        prefix,
        revokedAt: null,
      },
      select: publicApiKeySelect,
    });

    response.json({ apiKey: updated, key: rawKey });
  });

  app.patch('/api/api-keys/:id/revoke', requireAuth, async (request, response) => {
    const id = assertUuid(request.params.id, 'API key ID');
    const database = await getDb();

    const existing = await database.apiKey.findFirst({
      where: { id, userId: request.user.id },
      select: { id: true, revokedAt: true },
    });
    if (!existing) {
      throw new AppError(404, 'API_KEY_NOT_FOUND', 'API key not found.');
    }

    const updated = await database.apiKey.update({
      where: { id: existing.id },
      data: { revokedAt: existing.revokedAt ?? new Date() },
      select: publicApiKeySelect,
    });
    response.json({ apiKey: updated });
  });

  app.delete('/api/api-keys/:id', requireAuth, async (request, response) => {
    const id = assertUuid(request.params.id, 'API key ID');
    const database = await getDb();

    const existing = await database.apiKey.findFirst({
      where: { id, userId: request.user.id },
      select: { id: true },
    });
    if (!existing) {
      throw new AppError(404, 'API_KEY_NOT_FOUND', 'API key not found.');
    }

    await database.apiKey.delete({ where: { id: existing.id } });
    response.json({ message: 'API key deleted.' });
  });

  // Public submission endpoint (JSON and HTML form URL-encoded, CORS enabled)
  function applySubmitCors(response) {
    response.setHeader('Access-Control-Allow-Origin', '*');
    response.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    response.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-API-Key, Authorization');
  }

  function extractProvidedApiKey(request) {
    const headerKey = request.get('x-api-key');
    if (typeof headerKey === 'string' && headerKey.trim()) return headerKey.trim();

    const authHeader = request.get('authorization');
    if (typeof authHeader === 'string' && authHeader.toLowerCase().startsWith('bearer ')) {
      const token = authHeader.slice(7).trim();
      if (token) return token;
    }
    return null;
  }

  app.get('/api/public/forms/:id', async (request, response) => {
    const formId = assertUuid(request.params.id, 'Form ID');
    const database = await getDb();

    const form = await database.form.findUnique({
      where: { id: formId },
      select: {
        id: true,
        name: true,
        description: true,
        allowAttachments: true,
        honeypotEnabled: true,
        active: true,
      },
    });

    if (!form) {
      throw new AppError(404, 'FORM_NOT_FOUND', 'Form not found.');
    }

    response.json({
      form: {
        id: form.id,
        name: form.name,
        description: form.description ?? '',
        allowAttachments: Boolean(form.allowAttachments),
        honeypotEnabled: form.honeypotEnabled ?? true,
        active: form.active,
      },
    });
  });

  app.options('/api/submit/:formId', (_request, response) => {
    applySubmitCors(response);
    response.status(204).end();
  });

  app.post('/api/submit/:formId', submitLimiter, maybeParseMultipart, async (request, response) => {
    const startedAt = performance.now();
    applySubmitCors(response);
    const formId = assertUuid(request.params.formId, 'Form ID');
    const uploadedFiles = Array.isArray(request.files) ? request.files : [];

    const rawData = validateSubmissionPayload(request.body);
    const honeypot = rawData._gotcha;
    const captchaToken = rawData._captcha || rawData['g-recaptcha-response'] || rawData['cf-turnstile-response'];
    const explicitRedirect = validateRedirectUrl(rawData._redirect);

    // Strip internal control fields before storing in PostgreSQL
    const data = { ...rawData };
    delete data._gotcha;
    delete data._redirect;
    delete data._captcha;
    delete data['g-recaptcha-response'];
    delete data['cf-turnstile-response'];

    const database = await getDb();

    const form = await database.form.findUnique({
      where: { id: formId },
      select: {
        id: true,
        userId: true,
        name: true,
        notificationEmail: true,
        honeypotEnabled: true,
        captchaProvider: true,
        captchaSecret: true,
        allowedDomains: true,
        rateLimitMax: true,
        autoResponderEnabled: true,
        autoResponderSubject: true,
        autoResponderMessage: true,
        webhookUrl: true,
        redirectUrl: true,
        allowAttachments: true,
        active: true,
        user: { select: { email: true } },
      },
    });

    if (!form) {
      throw new AppError(404, 'FORM_NOT_FOUND', 'Form not found.');
    }

    if (!form.active) {
      throw new AppError(403, 'FORM_INACTIVE', 'This form is not accepting submissions right now.');
    }

    // Per-form domain whitelisting (CORS)
    const requestHost = extractRequestOriginHost(request);
    if (!isDomainAllowed(requestHost, form.allowedDomains)) {
      throw new AppError(403, 'DOMAIN_NOT_ALLOWED', 'This domain is not whitelisted for this form.');
    }

    // Optional API key check + key-scoped domain whitelisting
    const providedKey = extractProvidedApiKey(request);
    if (providedKey) {
      const keyHash = hashApiKey(providedKey);
      const apiKey = await database.apiKey.findUnique({
        where: { keyHash },
        select: { id: true, userId: true, revokedAt: true, allowedDomains: true },
      });
      if (!apiKey || apiKey.revokedAt || apiKey.userId !== form.userId) {
        throw new AppError(401, 'INVALID_API_KEY', 'The provided API key is invalid or revoked.');
      }
      if (!isDomainAllowed(requestHost, apiKey.allowedDomains)) {
        throw new AppError(403, 'DOMAIN_NOT_ALLOWED', 'This domain is not whitelisted for this API key.');
      }
    }

    // Custom per-IP hourly rate limit
    if (Number.isInteger(form.rateLimitMax) && form.rateLimitMax > 0) {
      const rateCheck = checkFormRateLimit(form.id, request.ip, form.rateLimitMax);
      response.setHeader('X-Form-RateLimit-Limit', String(form.rateLimitMax));
      response.setHeader('X-Form-RateLimit-Remaining', String(rateCheck.remaining));
      if (!rateCheck.allowed) {
        response.setHeader('Retry-After', String(rateCheck.retryAfterSeconds));
        throw new AppError(429, 'FORM_RATE_LIMITED', 'Form submission rate limit exceeded. Please try again later.');
      }
    }

    const contentType = request.get('content-type') || '';
    const isBrowserForm = (contentType.includes('application/x-www-form-urlencoded') || contentType.includes('multipart/form-data'))
      && request.accepts(['json', 'html']) === 'html';
    const redirectTarget = explicitRedirect || validateRedirectUrl(form.redirectUrl);

    async function incrementSpamCounter() {
      if (typeof database.form.update === 'function') {
        try {
          await database.form.update({
            where: { id: form.id },
            data: { spamCount: { increment: 1 } },
          });
        } catch {
          // Ignore if mock DB doesn't support atomic increment
        }
      }
    }

    // Built-in no-CAPTCHA spam protection: silently discard submissions where bots fill _gotcha
    if ((form.honeypotEnabled ?? true) && typeof honeypot === 'string' && honeypot.trim().length > 0) {
      await incrementSpamCounter();
      if (isBrowserForm && redirectTarget) return response.redirect(303, redirectTarget);
      if (isBrowserForm) return response.status(200).type('html').send(renderSubmissionHtmlPage(form.name));
      return response.status(200).json({ message: 'Submission received.', filtered: true });
    }

    // Optional reCAPTCHA / Turnstile verification
    if (form.captchaProvider) {
      const captchaResult = await activeVerifyCaptcha({
        provider: form.captchaProvider,
        secret: form.captchaSecret,
        token: captchaToken,
        remoteIp: request.ip,
      });
      if (!captchaResult.ok) {
        await incrementSpamCounter();
        throw new AppError(400, captchaResult.reason || 'CAPTCHA_FAILED', 'CAPTCHA verification failed. Please try again.');
      }
    }

    if (uploadedFiles.length > 0 && !form.allowAttachments) {
      throw new AppError(400, 'ATTACHMENTS_DISABLED', 'File attachments are not enabled for this form.');
    }

    if (Object.keys(data).length === 0 && uploadedFiles.length === 0) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Please include at least one form field.');
    }

    const attachments = [];
    for (const file of uploadedFiles) {
      attachments.push(await activeStorage.saveAttachment(file, { formId: form.id }));
    }

    const latencyMs = Math.max(1, Math.round(performance.now() - startedAt));

    const submission = await database.submission.create({
      data: {
        formId: form.id,
        data,
        ...(attachments.length > 0 ? { attachments } : {}),
        latencyMs,
      },
      select: {
        id: true,
        formId: true,
        data: true,
        attachments: true,
        latencyMs: true,
        createdAt: true,
      },
    });

    const recipientEmail = form.notificationEmail || form.user?.email || null;
    if (recipientEmail) {
      try {
        await activeMailer.sendSubmissionNotification({
          formName: form.name,
          recipientEmail,
          submissionId: submission.id,
          submissionData: data,
          receivedAt: submission.createdAt,
        });
      } catch (mailError) {
        console.error('Failed to send submission notification email:', mailError?.message || mailError);
      }
    }

    if (form.autoResponderEnabled && typeof activeMailer.sendAutoResponder === 'function') {
      const senderEmail = Object.entries(data).find(([k]) => k.toLowerCase() === 'email')?.[1];
      if (senderEmail) {
        try {
          await activeMailer.sendAutoResponder({
            formName: form.name,
            senderEmail,
            subject: form.autoResponderSubject,
            message: form.autoResponderMessage,
            submissionData: data,
          });
        } catch (autoReplyError) {
          console.error('Failed to send auto-responder email:', autoReplyError?.message || autoReplyError);
        }
      }
    }

    if (form.webhookUrl) {
      try {
        await activeDeliverWebhook({
          webhookUrl: form.webhookUrl,
          formId: form.id,
          formName: form.name,
          submissionId: submission.id,
          data,
          attachments,
          createdAt: submission.createdAt,
        });
      } catch (webhookError) {
        console.error('Failed to deliver webhook:', webhookError?.message || webhookError);
      }
    }

    if (activeRealtime) {
      activeRealtime.broadcastToUser(form.userId, {
        type: 'submission.created',
        submission: toPublicSubmission({
          ...submission,
          form: { name: form.name },
        }),
      });
    }

    // Support custom _redirect or form.redirectUrl for HTML <form> posts, thank-you page by default, or JSON for API callers
    if (isBrowserForm && redirectTarget) {
      return response.redirect(303, redirectTarget);
    }
    if (isBrowserForm) {
      return response.status(201).type('html').send(renderSubmissionHtmlPage(form.name));
    }

    return response.status(201).json({
      message: 'Submission received.',
      submission: {
        id: submission.id,
        formId: submission.formId,
        attachments: submission.attachments ?? [],
        latencyMs: submission.latencyMs ?? latencyMs,
        createdAt: submission.createdAt,
      },
    });
  });

  // Submissions management (authenticated, scoped to current user)
  function parseDateBoundary(raw, endOfDay = false) {
    if (typeof raw !== 'string' || !raw.trim()) return null;
    const trimmed = raw.trim();
    const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(trimmed);
    const parsed = new Date(isDateOnly ? `${trimmed}T${endOfDay ? '23:59:59.999' : '00:00:00.000'}Z` : trimmed);
    if (Number.isNaN(parsed.getTime())) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Date filter must be a valid YYYY-MM-DD or ISO date.');
    }
    return parsed;
  }

  function parseSubmissionListParams(query) {
    const search = typeof query.search === 'string' ? query.search : '';
    let formId = null;
    if (typeof query.formId === 'string' && query.formId.trim() && query.formId !== 'all') {
      formId = assertUuid(query.formId.trim(), 'Form ID');
    }

    const fromDate = parseDateBoundary(query.from, false);
    const toDate = parseDateBoundary(query.to, true);

    const parsedLimit = Number.parseInt(String(query.limit ?? '100'), 10);
    const limit = Number.isFinite(parsedLimit) ? Math.min(Math.max(parsedLimit, 1), 200) : 100;

    const parsedOffset = Number.parseInt(String(query.offset ?? '0'), 10);
    const offset = Number.isFinite(parsedOffset) ? Math.max(parsedOffset, 0) : 0;

    return { search, formId, fromDate, toDate, limit, offset };
  }

  app.get('/api/submissions', requireAuth, async (request, response) => {
    const { search, formId, fromDate, toDate, limit, offset } = parseSubmissionListParams(request.query);
    const database = await getDb();
    const { submissions, total } = await queryUserSubmissions(database, {
      userId: request.user.id,
      formId,
      search,
      fromDate,
      toDate,
      limit,
      offset,
    });
    response.json({ submissions, total, limit, offset });
  });

  app.get('/api/submissions/export', requireAuth, async (request, response) => {
    const { search, formId, fromDate, toDate } = parseSubmissionListParams(request.query);
    const format = String(request.query.format ?? 'csv').toLowerCase() === 'json' ? 'json' : 'csv';
    const database = await getDb();
    const { submissions } = await queryUserSubmissions(database, {
      userId: request.user.id,
      formId,
      search,
      fromDate,
      toDate,
      limit: 5000,
      offset: 0,
    });

    if (format === 'json') {
      response.setHeader('Content-Type', 'application/json; charset=utf-8');
      response.setHeader('Content-Disposition', 'attachment; filename="contact-flow-submissions.json"');
      return response.send(JSON.stringify(submissions, null, 2));
    }

    const csv = buildSubmissionsCsv(submissions);
    response.setHeader('Content-Type', 'text/csv; charset=utf-8');
    response.setHeader('Content-Disposition', 'attachment; filename="contact-flow-submissions.csv"');
    return response.send(csv);
  });

  app.get('/api/submissions/:id', requireAuth, async (request, response) => {
    const id = assertUuid(request.params.id, 'Submission ID');
    const database = await getDb();
    const submission = await database.submission.findFirst({
      where: { id, form: { userId: request.user.id } },
      select: {
        id: true,
        formId: true,
        data: true,
        attachments: true,
        isSpam: true,
        latencyMs: true,
        createdAt: true,
        form: { select: { name: true } },
      },
    });
    if (!submission) {
      throw new AppError(404, 'SUBMISSION_NOT_FOUND', 'Submission not found.');
    }
    response.json({ submission: toPublicSubmission(submission) });
  });

  app.get('/api/submissions/:id/attachments/:index', requireAuth, async (request, response) => {
    const id = assertUuid(request.params.id, 'Submission ID');
    const index = Number.parseInt(String(request.params.index), 10);
    if (!Number.isInteger(index) || index < 0) {
      throw new AppError(400, 'INVALID_ATTACHMENT', 'Invalid attachment index.');
    }

    const database = await getDb();
    const submission = await database.submission.findFirst({
      where: { id, form: { userId: request.user.id } },
      select: { id: true, attachments: true },
    });
    if (!submission) {
      throw new AppError(404, 'SUBMISSION_NOT_FOUND', 'Submission not found.');
    }

    const attachments = Array.isArray(submission.attachments) ? submission.attachments : [];
    const attachment = attachments[index];
    if (!attachment) {
      throw new AppError(404, 'ATTACHMENT_NOT_FOUND', 'Attachment not found.');
    }

    const signedUrl = await activeStorage.getSignedDownloadUrl(attachment);
    if (signedUrl) {
      return response.redirect(302, signedUrl);
    }

    const buffer = await activeStorage.readLocalAttachment(attachment);
    response.setHeader('Content-Type', attachment.contentType || 'application/octet-stream');
    response.setHeader('Content-Disposition', `attachment; filename="${attachment.filename || 'attachment'}"`);
    return response.send(buffer);
  });

  app.delete('/api/submissions/:id', requireAuth, async (request, response) => {
    const id = assertUuid(request.params.id, 'Submission ID');
    const database = await getDb();
    const existing = await database.submission.findFirst({
      where: { id, form: { userId: request.user.id } },
      select: { id: true },
    });
    if (!existing) {
      throw new AppError(404, 'SUBMISSION_NOT_FOUND', 'Submission not found.');
    }
    await database.submission.delete({ where: { id: existing.id } });
    response.json({ message: 'Submission deleted.' });
  });

  // Dashboard statistics (authenticated, scoped to current user)
  app.get('/api/dashboard/stats', requireAuth, async (request, response) => {
    const database = await getDb();
    const userId = request.user.id;

    // Optional browser timezone offset (same sign as Date.prototype.getTimezoneOffset)
    const rawOffset = Number.parseInt(String(request.query.tzOffsetMinutes ?? '0'), 10);
    const tzOffsetMinutes = Number.isFinite(rawOffset)
      ? Math.max(-840, Math.min(840, rawOffset))
      : 0;
    const offsetMs = tzOffsetMinutes * 60 * 1000;

    const nowShifted = new Date(Date.now() - offsetMs);
    const days = Array.from({ length: 7 }, (_, index) => {
      const shiftedDay = new Date(Date.UTC(
        nowShifted.getUTCFullYear(),
        nowShifted.getUTCMonth(),
        nowShifted.getUTCDate() - 6 + index,
      ));
      const key = `${shiftedDay.getUTCFullYear()}-${String(shiftedDay.getUTCMonth() + 1).padStart(2, '0')}-${String(shiftedDay.getUTCDate()).padStart(2, '0')}`;
      const label = new Intl.DateTimeFormat('en-US', {
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC',
      }).format(shiftedDay);
      return { key, label, count: 0 };
    });

    const firstDayStartUtc = new Date(Date.UTC(
      nowShifted.getUTCFullYear(),
      nowShifted.getUTCMonth(),
      nowShifted.getUTCDate() - 6,
    ) + offsetMs);

    const [
      totalForms,
      activeForms,
      totalSubmissions,
      recentRows,
      windowRows,
      userForms,
      latencyStats,
    ] = await Promise.all([
      database.form.count({ where: { userId } }),
      database.form.count({ where: { userId, active: true } }),
      database.submission.count({ where: { form: { userId } } }),
      database.submission.findMany({
        where: { form: { userId } },
        orderBy: { createdAt: 'desc' },
        take: 3,
        select: {
          id: true,
          formId: true,
          data: true,
          attachments: true,
          latencyMs: true,
          createdAt: true,
          form: { select: { name: true } },
        },
      }),
      database.submission.findMany({
        where: {
          form: { userId },
          createdAt: { gte: firstDayStartUtc },
        },
        select: { createdAt: true },
      }),
      typeof database.form.findMany === 'function'
        ? database.form.findMany({
          where: { userId },
          select: {
            id: true,
            name: true,
            spamCount: true,
            _count: { select: { submissions: true } },
          },
        })
        : Promise.resolve([]),
      typeof database.submission.aggregate === 'function'
        ? database.submission.aggregate({
          where: { form: { userId }, latencyMs: { not: null } },
          _avg: { latencyMs: true },
        })
        : Promise.resolve({ _avg: { latencyMs: null } }),
    ]);

    const byDay = new Map(days.map((day) => [day.key, day]));
    for (const row of windowRows) {
      const shifted = new Date(new Date(row.createdAt).getTime() - offsetMs);
      const key = `${shifted.getUTCFullYear()}-${String(shifted.getUTCMonth() + 1).padStart(2, '0')}-${String(shifted.getUTCDate()).padStart(2, '0')}`;
      const bucket = byDay.get(key);
      if (bucket) bucket.count += 1;
    }

    const spamBlocked = userForms.reduce((sum, item) => sum + (item.spamCount ?? 0), 0);
    const totalAttempts = totalSubmissions + spamBlocked;
    const spamRatePercent = totalAttempts > 0 ? Number(((spamBlocked / totalAttempts) * 100).toFixed(1)) : 0;
    const avgLatencyMs = latencyStats?._avg?.latencyMs != null
      ? Math.round(Number(latencyStats._avg.latencyMs))
      : null;

    const topForms = [...userForms]
      .map((item) => ({
        id: item.id,
        name: item.name,
        submissions: item._count?.submissions ?? 0,
        spamBlocked: item.spamCount ?? 0,
      }))
      .sort((a, b) => b.submissions - a.submissions)
      .slice(0, 5);

    response.json({
      stats: {
        totalForms,
        activeForms,
        totalSubmissions,
        spamBlocked,
        spamRatePercent,
        avgLatencyMs,
        topForms,
        dailyCounts: days,
        recentSubmissions: recentRows.map(toPublicSubmission),
      },
    });
  });

  app.use('/api', notFoundHandler);

  if (staticDir && existsSync(staticDir)) {
    const indexPath = path.join(staticDir, 'index.html');
    app.use(express.static(staticDir));
    if (existsSync(indexPath)) {
      app.get('/{*splat}', (_request, response) => {
        response.sendFile(indexPath);
      });
    }
  }

  app.use(errorHandler);

  return app;
}

export const app = createApp();

