-- CreateEnum
CREATE TYPE "module_install_source" AS ENUM ('agent', 'cli');

-- CreateEnum
CREATE TYPE "module_install_state" AS ENUM ('pending', 'approved', 'declined', 'expired', 'failed', 'superseded', 'withdrawn');

-- CreateTable
CREATE TABLE "module_install_request" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "user_id" UUID NOT NULL,
    "source" "module_install_source" NOT NULL,
    "draft_name" TEXT,
    "module_id" TEXT NOT NULL,
    "name" JSONB NOT NULL,
    "version" TEXT NOT NULL,
    "sha256" TEXT NOT NULL,
    "base_sha256" TEXT,
    "archive" BYTEA,
    "state" "module_install_state" NOT NULL DEFAULT 'pending',
    "announced_at" TIMESTAMPTZ(3),
    "telegram_message_id" INTEGER,
    "message_closed" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "resolved_at" TIMESTAMPTZ(3),

    CONSTRAINT "module_install_request_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "module_install_request_user_id_state_idx" ON "module_install_request"("user_id", "state");

-- AddForeignKey
ALTER TABLE "module_install_request" ADD CONSTRAINT "module_install_request_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

