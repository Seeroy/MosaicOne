-- CreateEnum
CREATE TYPE "module_draft_kind" AS ENUM ('entity', 'tool');

-- CreateEnum
CREATE TYPE "module_draft_status" AS ENUM ('pending', 'saving', 'saved', 'declined', 'undone');

-- CreateTable
CREATE TABLE "module_draft" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "user_id" UUID NOT NULL,
    "module_slug" TEXT NOT NULL,
    "kind" "module_draft_kind" NOT NULL,
    "name" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "status" "module_draft_status" NOT NULL DEFAULT 'pending',
    "origin" TEXT NOT NULL,
    "preview" JSONB,
    "result" JSONB,
    "error" TEXT,
    "reversible" BOOLEAN NOT NULL DEFAULT false,
    "undo_until" TIMESTAMPTZ(3),
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "decided_at" TIMESTAMPTZ(3),

    CONSTRAINT "module_draft_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "module_draft_user_id_status_created_at_idx" ON "module_draft"("user_id", "status", "created_at" DESC);

-- CreateIndex
CREATE INDEX "module_draft_user_id_module_slug_status_idx" ON "module_draft"("user_id", "module_slug", "status");

-- AddForeignKey
ALTER TABLE "module_draft" ADD CONSTRAINT "module_draft_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
