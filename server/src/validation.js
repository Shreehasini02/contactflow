import { AppError } from './errors.js';
import { normalizeAllowedDomains } from './security.js';
import { validateWebhookUrl } from './webhooks.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value) {
  return typeof value === 'string' && UUID_PATTERN.test(value);
}

export function validateName(value, { required = false, field = 'name' } = {}) {
  if (value === undefined || value === null) {
    if (required) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Please fix the highlighted fields.', {
        [field]: 'Name is required.',
      });
    }
    return undefined;
  }

  if (typeof value !== 'string') {
    throw new AppError(400, 'VALIDATION_ERROR', 'Please fix the highlighted fields.', {
      [field]: 'Name must be text.',
    });
  }

  const trimmed = value.trim();
  if (required && !trimmed) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Please fix the highlighted fields.', {
      [field]: 'Name is required.',
    });
  }

  if (trimmed.length > 100) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Please fix the highlighted fields.', {
      [field]: 'Name must be 100 characters or fewer.',
    });
  }

  return trimmed || null;
}

export function validateRegisterInput(body) {
  const details = {};
  let name = null;
  let email = '';
  let password = '';

  if (body?.name !== undefined && body?.name !== null) {
    if (typeof body.name !== 'string') {
      details.name = 'Name must be text.';
    } else {
      const trimmed = body.name.trim();
      if (trimmed.length > 100) {
        details.name = 'Name must be 100 characters or fewer.';
      } else {
        name = trimmed || null;
      }
    }
  }

  if (typeof body?.email !== 'string') {
    details.email = 'Email address is required.';
  } else {
    email = body.email.trim().toLowerCase();
    if (!email) {
      details.email = 'Email address is required.';
    } else if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
      details.email = 'Enter a valid email address.';
    }
  }

  if (typeof body?.password !== 'string') {
    details.password = 'Password is required.';
  } else {
    password = body.password;
    if (password.length < 8) {
      details.password = 'Password must be at least 8 characters long.';
    } else if (password.length > 128) {
      details.password = 'Password must be 128 characters or fewer.';
    }
  }

  if (Object.keys(details).length > 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Please fix the highlighted fields.', details);
  }

  return { name, email, password };
}

export function validateLoginInput(body) {
  const details = {};
  let email = '';
  let password = '';

  if (typeof body?.email !== 'string' || !body.email.trim()) {
    details.email = 'Email address is required.';
  } else {
    email = body.email.trim().toLowerCase();
    if (!EMAIL_PATTERN.test(email)) {
      details.email = 'Enter a valid email address.';
    }
  }

  if (typeof body?.password !== 'string' || body.password.length === 0) {
    details.password = 'Password is required.';
  } else {
    password = body.password;
  }

  if (Object.keys(details).length > 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Please fix the highlighted fields.', details);
  }

  return { email, password };
}

export function validateProfileUpdateInput(body) {
  const name = validateName(body?.name, { required: true, field: 'name' });
  return { name };
}

export function assertUuid(value, label = 'Resource ID') {
  if (!isUuid(value)) {
    throw new AppError(400, 'INVALID_ID', `${label} is not a valid UUID.`);
  }
  return value;
}

function parseOptionalFormSettings(body, details) {
  const settings = {};

  if (body?.honeypotEnabled !== undefined) {
    if (typeof body.honeypotEnabled !== 'boolean') {
      details.honeypotEnabled = 'Honeypot setting must be true or false.';
    } else {
      settings.honeypotEnabled = body.honeypotEnabled;
    }
  }

  if (body?.captchaProvider !== undefined) {
    if (body.captchaProvider === null || body.captchaProvider === '') {
      settings.captchaProvider = null;
    } else if (body.captchaProvider === 'recaptcha' || body.captchaProvider === 'turnstile') {
      settings.captchaProvider = body.captchaProvider;
    } else {
      details.captchaProvider = 'CAPTCHA provider must be recaptcha, turnstile, or none.';
    }
  }

  if (body?.captchaSecret !== undefined) {
    if (body.captchaSecret === null || body.captchaSecret === '') {
      settings.captchaSecret = null;
    } else if (typeof body.captchaSecret !== 'string' || body.captchaSecret.trim().length > 255) {
      details.captchaSecret = 'CAPTCHA secret must be 255 characters or fewer.';
    } else {
      settings.captchaSecret = body.captchaSecret.trim();
    }
  }

  if (body?.allowedDomains !== undefined) {
    settings.allowedDomains = normalizeAllowedDomains(body.allowedDomains);
  }

  if (body?.rateLimitMax !== undefined) {
    if (body.rateLimitMax === null || body.rateLimitMax === '') {
      settings.rateLimitMax = null;
    } else {
      const parsed = Number(body.rateLimitMax);
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 10000) {
        details.rateLimitMax = 'Per-hour rate limit must be an integer between 1 and 10,000.';
      } else {
        settings.rateLimitMax = parsed;
      }
    }
  }

  if (body?.autoResponderEnabled !== undefined) {
    if (typeof body.autoResponderEnabled !== 'boolean') {
      details.autoResponderEnabled = 'Auto-responder toggle must be true or false.';
    } else {
      settings.autoResponderEnabled = body.autoResponderEnabled;
    }
  }

  if (body?.autoResponderSubject !== undefined) {
    if (body.autoResponderSubject === null) {
      settings.autoResponderSubject = null;
    } else if (typeof body.autoResponderSubject !== 'string' || body.autoResponderSubject.trim().length > 200) {
      details.autoResponderSubject = 'Auto-responder subject must be 200 characters or fewer.';
    } else {
      settings.autoResponderSubject = body.autoResponderSubject.trim() || null;
    }
  }

  if (body?.autoResponderMessage !== undefined) {
    if (body.autoResponderMessage === null) {
      settings.autoResponderMessage = null;
    } else if (typeof body.autoResponderMessage !== 'string' || body.autoResponderMessage.trim().length > 2000) {
      details.autoResponderMessage = 'Auto-responder message must be 2,000 characters or fewer.';
    } else {
      settings.autoResponderMessage = body.autoResponderMessage.trim() || null;
    }
  }

  if (body?.webhookUrl !== undefined) {
    if (body.webhookUrl === null || (typeof body.webhookUrl === 'string' && !body.webhookUrl.trim())) {
      settings.webhookUrl = null;
    } else {
      const validWebhook = validateWebhookUrl(body.webhookUrl);
      if (!validWebhook) {
        details.webhookUrl = 'Enter a valid http:// or https:// webhook URL.';
      } else {
        settings.webhookUrl = validWebhook;
      }
    }
  }

  if (body?.redirectUrl !== undefined) {
    if (body.redirectUrl === null || (typeof body.redirectUrl === 'string' && !body.redirectUrl.trim())) {
      settings.redirectUrl = null;
    } else {
      const validRedirect = validateRedirectUrl(body.redirectUrl);
      if (!validRedirect) {
        details.redirectUrl = 'Enter a valid /path or http(s):// redirect URL.';
      } else {
        settings.redirectUrl = validRedirect;
      }
    }
  }

  if (body?.allowAttachments !== undefined) {
    if (typeof body.allowAttachments !== 'boolean') {
      details.allowAttachments = 'Attachments toggle must be true or false.';
    } else {
      settings.allowAttachments = body.allowAttachments;
    }
  }

  return settings;
}

export function validateFormCreateInput(body) {
  const details = {};
  let name = '';
  let description = null;
  let notificationEmail = null;
  let active = true;

  if (typeof body?.name !== 'string' || !body.name.trim()) {
    details.name = 'Form name is required.';
  } else {
    name = body.name.trim();
    if (name.length > 100) {
      details.name = 'Form name must be 100 characters or fewer.';
    }
  }

  if (body?.description !== undefined && body?.description !== null) {
    if (typeof body.description !== 'string') {
      details.description = 'Description must be text.';
    } else {
      const trimmed = body.description.trim();
      if (trimmed.length > 500) {
        details.description = 'Description must be 500 characters or fewer.';
      } else {
        description = trimmed || null;
      }
    }
  }

  if (body?.notificationEmail !== undefined && body?.notificationEmail !== null) {
    if (typeof body.notificationEmail !== 'string') {
      details.notificationEmail = 'Notification email must be text.';
    } else {
      const trimmed = body.notificationEmail.trim().toLowerCase();
      if (trimmed) {
        if (trimmed.length > 254 || !EMAIL_PATTERN.test(trimmed)) {
          details.notificationEmail = 'Enter a valid notification email address.';
        } else {
          notificationEmail = trimmed;
        }
      }
    }
  }

  if (body?.active !== undefined) {
    if (typeof body.active !== 'boolean') {
      details.active = 'Active status must be true or false.';
    } else {
      active = body.active;
    }
  }

  const extra = parseOptionalFormSettings(body, details);

  if (Object.keys(details).length > 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Please fix the highlighted fields.', details);
  }

  return { name, description, notificationEmail, active, ...extra };
}

export function validateFormUpdateInput(body) {
  const details = {};
  const data = {};

  if (body?.name !== undefined) {
    if (typeof body.name !== 'string' || !body.name.trim()) {
      details.name = 'Form name is required.';
    } else {
      const trimmed = body.name.trim();
      if (trimmed.length > 100) {
        details.name = 'Form name must be 100 characters or fewer.';
      } else {
        data.name = trimmed;
      }
    }
  }

  if (body?.description !== undefined) {
    if (body.description === null) {
      data.description = null;
    } else if (typeof body.description !== 'string') {
      details.description = 'Description must be text.';
    } else {
      const trimmed = body.description.trim();
      if (trimmed.length > 500) {
        details.description = 'Description must be 500 characters or fewer.';
      } else {
        data.description = trimmed || null;
      }
    }
  }

  if (body?.notificationEmail !== undefined) {
    if (body.notificationEmail === null) {
      data.notificationEmail = null;
    } else if (typeof body.notificationEmail !== 'string') {
      details.notificationEmail = 'Notification email must be text.';
    } else {
      const trimmed = body.notificationEmail.trim().toLowerCase();
      if (!trimmed) {
        data.notificationEmail = null;
      } else if (trimmed.length > 254 || !EMAIL_PATTERN.test(trimmed)) {
        details.notificationEmail = 'Enter a valid notification email address.';
      } else {
        data.notificationEmail = trimmed;
      }
    }
  }

  if (body?.active !== undefined) {
    if (typeof body.active !== 'boolean') {
      details.active = 'Active status must be true or false.';
    } else {
      data.active = body.active;
    }
  }

  Object.assign(data, parseOptionalFormSettings(body, details));

  if (Object.keys(details).length > 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Please fix the highlighted fields.', details);
  }

  if (Object.keys(data).length === 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Provide at least one field to update.');
  }

  return data;
}

export function validateApiKeyCreateInput(body) {
  const details = {};
  let name = '';
  let environment = 'production';

  if (typeof body?.name !== 'string' || !body.name.trim()) {
    details.name = 'API key name is required.';
  } else {
    name = body.name.trim();
    if (name.length > 100) {
      details.name = 'API key name must be 100 characters or fewer.';
    }
  }

  if (body?.environment !== undefined) {
    if (body.environment === 'production' || body.environment === 'development') {
      environment = body.environment;
    } else {
      details.environment = 'Environment must be production or development.';
    }
  }

  if (Object.keys(details).length > 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Please fix the highlighted fields.', details);
  }

  const allowedDomains = normalizeAllowedDomains(body?.allowedDomains);
  return { name, environment, allowedDomains };
}

export function validateSubmissionPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Submission data must be a JSON object or form payload.');
  }

  const entries = Object.entries(body);
  if (entries.length === 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Please include at least one form field.');
  }

  if (entries.length > 50) {
    throw new AppError(400, 'VALIDATION_ERROR', 'A submission may contain at most 50 fields.');
  }

  const sanitized = {};
  for (const [rawKey, rawValue] of entries) {
    const key = String(rawKey).trim();
    if (!key || key.length > 100) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Field names must be between 1 and 100 characters.');
    }

    if (rawValue === null || rawValue === undefined) {
      sanitized[key] = '';
    } else if (typeof rawValue === 'string') {
      if (rawValue.length > 10000) {
        throw new AppError(400, 'VALIDATION_ERROR', `Field "${key}" exceeds the 10,000 character limit.`);
      }
      sanitized[key] = rawValue.trim();
    } else if (typeof rawValue === 'number' || typeof rawValue === 'boolean') {
      sanitized[key] = rawValue;
    } else {
      throw new AppError(400, 'VALIDATION_ERROR', `Field "${key}" must be a text, number, or boolean value.`);
    }
  }

  return sanitized;
}

export function validateRedirectUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  // Allow safe relative paths (starting with single '/')
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }

  return null;
}



