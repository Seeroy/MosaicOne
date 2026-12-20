-- CreateTable
CREATE TABLE "app_log" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "level" TEXT NOT NULL,
    "process" TEXT NOT NULL,
    "context" TEXT,
    "module_id" TEXT,
    "request_id" TEXT,
    "message" TEXT NOT NULL,
    "stack" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "app_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "app_log_created_at_idx" ON "app_log"("created_at" DESC);

-- CreateIndex
CREATE INDEX "app_log_level_created_at_idx" ON "app_log"("level", "created_at" DESC);
