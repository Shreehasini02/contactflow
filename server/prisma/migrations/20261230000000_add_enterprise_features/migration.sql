-- AlterTable
ALTER TABLE "Form"
ADD COLUMN "honeypotEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "captchaProvider" TEXT,
ADD COLUMN "captchaSecret" TEXT,
ADD COLUMN "allowedDomains" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "rateLimitMax" INTEGER,
ADD COLUMN "autoResponderEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "autoResponderSubject" TEXT,
ADD COLUMN "autoResponderMessage" TEXT,
ADD COLUMN "webhookUrl" TEXT,
ADD COLUMN "redirectUrl" TEXT,
ADD COLUMN "allowAttachments" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "spamCount" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "ApiKey"
ADD COLUMN "environment" TEXT NOT NULL DEFAULT 'production',
ADD COLUMN "allowedDomains" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "Submission"
ADD COLUMN "attachments" JSONB,
ADD COLUMN "isSpam" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "latencyMs" INTEGER;
