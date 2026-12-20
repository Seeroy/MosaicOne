-- AlterTable
ALTER TABLE "ai_provider" ADD COLUMN     "models" JSONB,
ADD COLUMN     "models_checked_at" TIMESTAMPTZ(3),
ADD COLUMN     "models_error_code" TEXT,
ADD COLUMN     "models_fetched_at" TIMESTAMPTZ(3);
