import { createHash, randomBytes } from 'node:crypto';

export const publicApiKeySelect = {
  id: true,
  name: true,
  prefix: true,
  environment: true,
  allowedDomains: true,
  revokedAt: true,
  createdAt: true,
  updatedAt: true,
};

export function hashApiKey(rawKey) {
  return createHash('sha256').update(rawKey).digest('hex');
}

export function generateApiKey(environment = 'production') {
  const envPrefix = environment === 'development' ? 'cf_dev_' : 'cf_live_';
  const rawKey = `${envPrefix}${randomBytes(24).toString('base64url')}`;
  const prefix = rawKey.slice(0, 16);
  const keyHash = hashApiKey(rawKey);
  return { rawKey, prefix, keyHash };
}
