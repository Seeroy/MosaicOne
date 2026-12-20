-- AlterEnum
ALTER TYPE "ai_role_key" ADD VALUE 'image';

-- AlterTable
ALTER TABLE "ai_assignment" ADD COLUMN "daily_limit" INTEGER;

-- AlterTable
ALTER TABLE "message" ADD COLUMN "variant_of" UUID;

-- AlterTable
ALTER TABLE "agent_run" ADD COLUMN "variant_of" UUID;
