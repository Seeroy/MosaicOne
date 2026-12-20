-- CreateTable
CREATE TABLE "admin_audit_log" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "admin_id" UUID NOT NULL,
    "admin_name" TEXT,
    "action" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "target_user_id" UUID,
    "target_name" TEXT,
    "resource_type" TEXT,
    "resource_id" TEXT,
    "resource_name" TEXT,
    "changes" JSONB NOT NULL DEFAULT '[]',
    "result" TEXT NOT NULL,
    "error" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_audit_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "admin_audit_log_created_at_idx" ON "admin_audit_log"("created_at" DESC);

-- CreateIndex
CREATE INDEX "admin_audit_log_target_user_id_created_at_idx" ON "admin_audit_log"("target_user_id", "created_at" DESC);
