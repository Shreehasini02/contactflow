import { createHmac, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { AppError } from './errors.js';

const scrypt = promisify(scryptCallback);

export const SESSION_COOKIE_NAME = 'cf_session';
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

const SCRYPT_KEY_LENGTH = 64;

export const publicUserSelect = {
  id: true,
  email: true,
  name: true,
  createdAt: true,
  updatedAt: true,
};

export function toPublicUser(user) {
  return {
    id: user.id,
    email: user.email,
    name: user.name ?? null,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const derivedKey = await scrypt(password, salt, SCRYPT_KEY_LENGTH);
  return `scrypt:${salt}:${derivedKey.toString('hex')}`;
}

export async function verifyPassword(password, storedHash) {
  if (typeof password !== 'string' || typeof storedHash !== 'string') return false;
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;

  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex || expectedHex.length % 2 !== 0) return false;

  const expectedBuffer = Buffer.from(expectedHex, 'hex');
  const actualBuffer = await scrypt(password, salt, expectedBuffer.length);
  if (actualBuffer.length !== expectedBuffer.length) return false;

  return timingSafeEqual(actualBuffer, expectedBuffer);
}

function base64UrlEncode(input) {
  return Buffer.from(input).toString('base64url');
}

function base64UrlDecode(input) {
  return Buffer.from(input, 'base64url').toString('utf8');
}

function signHmac(data, secret) {
  return createHmac('sha256', secret).update(data).digest('base64url');
}

export function signSessionToken(payload, secret, expiresInSeconds = SESSION_MAX_AGE_SECONDS) {
  const nowSeconds = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = base64UrlEncode(JSON.stringify({
    ...payload,
    iat: nowSeconds,
    exp: nowSeconds + expiresInSeconds,
  }));
  const signingInput = `${header}.${body}`;
  const signature = signHmac(signingInput, secret);
  return `${signingInput}.${signature}`;
}

export function verifySessionToken(token, secret) {
  if (typeof token !== 'string' || typeof secret !== 'string' || !secret) return null;

  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [headerEncoded, bodyEncoded, signatureEncoded] = parts;
  if (!headerEncoded || !bodyEncoded || !signatureEncoded) return null;

  const signingInput = `${headerEncoded}.${bodyEncoded}`;
  const expectedSignature = signHmac(signingInput, secret);
  const expectedBuffer = Buffer.from(expectedSignature);
  const actualBuffer = Buffer.from(signatureEncoded);
  if (expectedBuffer.length !== actualBuffer.length) return null;
  if (!timingSafeEqual(expectedBuffer, actualBuffer)) return null;

  try {
    const header = JSON.parse(base64UrlDecode(headerEncoded));
    if (header.alg !== 'HS256' || header.typ !== 'JWT') return null;

    const payload = JSON.parse(base64UrlDecode(bodyEncoded));
    const nowSeconds = Math.floor(Date.now() / 1000);
    if (typeof payload.exp !== 'number' || payload.exp <= nowSeconds) return null;
    if (typeof payload.sub !== 'string' || !payload.sub) return null;

    return payload;
  } catch {
    return null;
  }
}

export function parseCookies(cookieHeader) {
  const cookies = {};
  if (typeof cookieHeader !== 'string' || !cookieHeader) return cookies;

  for (const part of cookieHeader.split(';')) {
    const separatorIndex = part.indexOf('=');
    if (separatorIndex === -1) continue;
    const key = part.slice(0, separatorIndex).trim();
    const rawValue = part.slice(separatorIndex + 1).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(rawValue);
    } catch {
      cookies[key] = rawValue;
    }
  }
  return cookies;
}

export function setSessionCookie(response, token, { secure = process.env.NODE_ENV === 'production' } = {}) {
  response.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS * 1000,
  });
}

export function clearSessionCookie(response, { secure = process.env.NODE_ENV === 'production' } = {}) {
  response.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
  });
}

export function createRequireAuth({ getDb, getJwtSecret }) {
  return async function requireAuth(request, _response, next) {
    const cookies = parseCookies(request.headers.cookie);
    const token = cookies[SESSION_COOKIE_NAME];
    if (!token) {
      throw new AppError(401, 'UNAUTHORIZED', 'Please log in to continue.');
    }

    const secret = getJwtSecret();
    const payload = verifySessionToken(token, secret);
    if (!payload) {
      throw new AppError(401, 'UNAUTHORIZED', 'Your session has expired. Please log in again.');
    }

    const db = await getDb();
    const user = await db.user.findUnique({
      where: { id: payload.sub },
      select: publicUserSelect,
    });

    if (!user) {
      throw new AppError(401, 'UNAUTHORIZED', 'Your session is no longer valid. Please log in again.');
    }

    request.user = toPublicUser(user);
    return next();
  };
}
