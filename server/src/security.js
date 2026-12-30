export function normalizeDomainEntry(raw) {
  if (typeof raw !== 'string') return '';
  let value = raw.trim().toLowerCase();
  if (!value) return '';

  if (value.startsWith('http://') || value.startsWith('https://')) {
    try {
      const parsed = new URL(value);
      value = parsed.host;
    } catch {
      return '';
    }
  } else {
    value = value.split('/')[0].trim();
  }

  return value.slice(0, 253);
}

export function normalizeAllowedDomains(input) {
  if (input === undefined || input === null) return [];
  const rawList = Array.isArray(input)
    ? input
    : typeof input === 'string'
      ? input.split(/[\n,]+/)
      : [];

  const unique = new Set();
  for (const item of rawList) {
    const normalized = normalizeDomainEntry(String(item));
    if (normalized) unique.add(normalized);
    if (unique.size >= 50) break;
  }
  return [...unique];
}

export function extractRequestOriginHost(request) {
  const origin = request.get('origin');
  if (origin && origin !== 'null') {
    try {
      return new URL(origin).host.toLowerCase();
    } catch {
      return '';
    }
  }

  const referer = request.get('referer');
  if (referer) {
    try {
      return new URL(referer).host.toLowerCase();
    } catch {
      return '';
    }
  }

  return '';
}

export function isDomainAllowed(requestHost, allowedDomains = []) {
  if (!Array.isArray(allowedDomains) || allowedDomains.length === 0) {
    return true;
  }
  if (!requestHost) {
    return false;
  }

  const hostOnly = requestHost.split(':')[0];
  return allowedDomains.some((pattern) => {
    const cleanPattern = pattern.toLowerCase();
    if (cleanPattern.startsWith('*.')) {
      const suffix = cleanPattern.slice(1);
      return hostOnly.endsWith(suffix) && hostOnly.length > suffix.length;
    }
    return requestHost === cleanPattern || hostOnly === cleanPattern.split(':')[0];
  });
}

export async function verifyCaptchaToken({
  provider,
  secret,
  token,
  remoteIp,
  fetchImpl = fetch,
}) {
  if (!provider) return { ok: true };
  if (!secret) return { ok: false, reason: 'CAPTCHA_NOT_CONFIGURED' };
  if (typeof token !== 'string' || !token.trim()) {
    return { ok: false, reason: 'CAPTCHA_REQUIRED' };
  }

  const verifyUrl = provider === 'turnstile'
    ? 'https://challenges.cloudflare.com/turnstile/v0/siteverify'
    : 'https://www.google.com/recaptcha/api/siteverify';

  const body = new URLSearchParams({
    secret,
    response: token.trim(),
  });
  if (remoteIp) body.set('remoteip', remoteIp);

  const response = await fetchImpl(verifyUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
    signal: AbortSignal.timeout(5000),
  });

  if (!response.ok) {
    return { ok: false, reason: 'CAPTCHA_VERIFICATION_FAILED' };
  }

  const result = await response.json();
  return result?.success
    ? { ok: true }
    : { ok: false, reason: 'CAPTCHA_INVALID' };
}

export function createPerFormRateLimiter({ windowMs = 3_600_000 } = {}) {
  const buckets = new Map();

  function cleanup(now) {
    if (buckets.size < 1000) return;
    for (const [key, entry] of buckets) {
      if (entry.resetAt <= now) buckets.delete(key);
    }
  }

  return function checkFormLimit(formId, ip, maxRequests) {
    if (!Number.isInteger(maxRequests) || maxRequests <= 0) {
      return { allowed: true };
    }

    const now = Date.now();
    cleanup(now);

    const bucketKey = `${formId}:${ip || 'unknown'}`;
    let entry = buckets.get(bucketKey);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      buckets.set(bucketKey, entry);
    }

    entry.count += 1;
    const remaining = Math.max(0, maxRequests - entry.count);
    const retryAfterSeconds = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));

    return {
      allowed: entry.count <= maxRequests,
      remaining,
      retryAfterSeconds,
    };
  };
}
