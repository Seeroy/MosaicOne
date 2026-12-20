-- CreateEnum
CREATE TYPE "share_level" AS ENUM ('read', 'write');

-- CreateEnum
CREATE TYPE "share_state" AS ENUM ('offered', 'active');

-- AlterTable
ALTER TABLE "record_link" ADD COLUMN "a_shared" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "b_shared" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "tool_call" ADD COLUMN "brought_content" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "share_grant" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "owner_id" UUID NOT NULL,
    "recipient_id" UUID NOT NULL,
    "space" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "resource_id" TEXT NOT NULL,
    "level" "share_level" NOT NULL DEFAULT 'read',
    "state" "share_state" NOT NULL DEFAULT 'offered',
    "assistant" BOOLEAN NOT NULL DEFAULT false,
    "in_brief" BOOLEAN NOT NULL DEFAULT false,
    "notify" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "accepted_at" TIMESTAMPTZ(3),

    CONSTRAINT "share_grant_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "share_grant_two_accounts" CHECK ("owner_id" <> "recipient_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "share_grant_recipient_id_space_kind_resource_id_key" ON "share_grant"("recipient_id", "space", "kind", "resource_id");

-- CreateIndex
CREATE INDEX "share_grant_owner_id_space_kind_resource_id_idx" ON "share_grant"("owner_id", "space", "kind", "resource_id");

-- CreateIndex
CREATE INDEX "share_grant_recipient_id_state_idx" ON "share_grant"("recipient_id", "state");

-- AddForeignKey
ALTER TABLE "share_grant" ADD CONSTRAINT "share_grant_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "share_grant" ADD CONSTRAINT "share_grant_recipient_id_fkey" FOREIGN KEY ("recipient_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- the views through which modules see grants live here, outside the schemas their roles own (ADR-0079)
CREATE SCHEMA IF NOT EXISTS "mosaic_share";
