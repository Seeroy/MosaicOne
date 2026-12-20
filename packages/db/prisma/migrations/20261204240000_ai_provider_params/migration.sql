-- AlterTable
ALTER TABLE "ai_provider" ADD COLUMN "params" JSONB NOT NULL DEFAULT '{}',
ADD COLUMN "private_url" TEXT;
