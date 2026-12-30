import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const defaultUploadDir = path.resolve(currentDir, '../uploads');

export function isS3Configured(env = process.env) {
  return Boolean(
    typeof env.AWS_S3_BUCKET === 'string' && env.AWS_S3_BUCKET.trim()
    && typeof env.AWS_REGION === 'string' && env.AWS_REGION.trim()
    && typeof env.AWS_ACCESS_KEY_ID === 'string' && env.AWS_ACCESS_KEY_ID.trim()
    && typeof env.AWS_SECRET_ACCESS_KEY === 'string' && env.AWS_SECRET_ACCESS_KEY.trim(),
  );
}

function sanitizeFilename(name) {
  const base = path.basename(String(name || 'attachment')).replace(/[^a-zA-Z0-9._-]/g, '_');
  return base.slice(0, 120) || 'attachment';
}

export function createAttachmentStorage({ env = process.env, localDir = defaultUploadDir, s3Client } = {}) {
  let cachedClient = s3Client ?? null;

  function getS3Client() {
    if (cachedClient) return cachedClient;
    if (!isS3Configured(env)) return null;
    cachedClient = new S3Client({
      region: env.AWS_REGION.trim(),
      credentials: {
        accessKeyId: env.AWS_ACCESS_KEY_ID.trim(),
        secretAccessKey: env.AWS_SECRET_ACCESS_KEY.trim(),
      },
    });
    return cachedClient;
  }

  return {
    isS3Configured: () => isS3Configured(env),

    async saveAttachment(file, { formId }) {
      const safeName = sanitizeFilename(file.originalname);
      const key = `forms/${formId}/${randomUUID()}-${safeName}`;
      const contentType = file.mimetype || 'application/octet-stream';
      const size = Number(file.size ?? file.buffer?.length ?? 0);

      const client = getS3Client();
      if (client) {
        await client.send(new PutObjectCommand({
          Bucket: env.AWS_S3_BUCKET.trim(),
          Key: key,
          Body: file.buffer,
          ContentType: contentType,
        }));
        return { key, filename: safeName, contentType, size, storage: 's3' };
      }

      const targetPath = path.join(localDir, key);
      await mkdir(path.dirname(targetPath), { recursive: true });
      await writeFile(targetPath, file.buffer);
      return { key, filename: safeName, contentType, size, storage: 'local' };
    },

    async getSignedDownloadUrl(attachment, { expiresInSeconds = 900 } = {}) {
      const client = getS3Client();
      if (!client || attachment.storage !== 's3') return null;

      return getSignedUrl(
        client,
        new GetObjectCommand({
          Bucket: env.AWS_S3_BUCKET.trim(),
          Key: attachment.key,
          ResponseContentDisposition: `attachment; filename="${sanitizeFilename(attachment.filename)}"`,
        }),
        { expiresIn: expiresInSeconds },
      );
    },

    async readLocalAttachment(attachment) {
      const resolvedRoot = path.resolve(localDir);
      const resolvedTarget = path.resolve(localDir, attachment.key);
      if (!resolvedTarget.startsWith(resolvedRoot)) {
        throw new Error('Invalid attachment path.');
      }
      return readFile(resolvedTarget);
    },
  };
}
