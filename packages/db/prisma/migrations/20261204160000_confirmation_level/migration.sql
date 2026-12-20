-- CreateEnum
CREATE TYPE "confirmation_level" AS ENUM ('ask', 'auto', 'auto_plus');

-- AlterTable
ALTER TABLE "conversation" ADD COLUMN "confirmation_level" "confirmation_level" NOT NULL DEFAULT 'ask';

-- AlterTable
ALTER TABLE "tool_call" ADD COLUMN "without_card" BOOLEAN NOT NULL DEFAULT false;
