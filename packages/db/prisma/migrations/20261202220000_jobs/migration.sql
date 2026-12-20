-- CreateEnum
CREATE TYPE "job_status" AS ENUM ('active', 'paused');

-- CreateEnum
CREATE TYPE "job_run_status" AS ENUM ('queued', 'running', 'completed', 'failed', 'stopped', 'skipped');

-- CreateTable
CREATE TABLE "job" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "user_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "instruction" TEXT NOT NULL,
    "adjustments" TEXT NOT NULL DEFAULT '',
    "rrule" TEXT NOT NULL,
    "time" TEXT NOT NULL,
    "time_zone" TEXT NOT NULL,
    "status" "job_status" NOT NULL DEFAULT 'active',
    "pause_reason" TEXT,
    "run_budget_rub" DECIMAL(14,2),
    "month_budget_rub" DECIMAL(14,2),
    "consecutive_failures" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "job_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_run" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "user_id" UUID NOT NULL,
    "job_id" UUID NOT NULL,
    "trigger" TEXT NOT NULL,
    "status" "job_run_status" NOT NULL DEFAULT 'queued',
    "reason" TEXT,
    "agent_run_id" UUID,
    "steps" INTEGER NOT NULL DEFAULT 0,
    "prompt_tokens" INTEGER NOT NULL DEFAULT 0,
    "completion_tokens" INTEGER NOT NULL DEFAULT 0,
    "cost_rub" DECIMAL(18,8),
    "cost_usd" DECIMAL(18,8),
    "error_code" TEXT,
    "error_detail" TEXT,
    "result" TEXT NOT NULL DEFAULT '',
    "drafts" INTEGER NOT NULL DEFAULT 0,
    "scheduled_for" TIMESTAMPTZ(3),
    "started_at" TIMESTAMPTZ(3),
    "finished_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "job_run_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_seen_item" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "user_id" UUID NOT NULL,
    "job_id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "title" TEXT NOT NULL DEFAULT '',
    "job_run_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "job_seen_item_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "job_user_id_created_at_idx" ON "job"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "job_run_job_id_created_at_idx" ON "job_run"("job_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "job_run_status_created_at_idx" ON "job_run"("status", "created_at");

-- CreateIndex
CREATE INDEX "job_seen_item_job_run_id_idx" ON "job_seen_item"("job_run_id");

-- CreateIndex
CREATE UNIQUE INDEX "job_seen_item_job_id_key_key" ON "job_seen_item"("job_id", "key");

-- AddForeignKey
ALTER TABLE "job" ADD CONSTRAINT "job_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_run" ADD CONSTRAINT "job_run_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_run" ADD CONSTRAINT "job_run_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "job"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_seen_item" ADD CONSTRAINT "job_seen_item_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_seen_item" ADD CONSTRAINT "job_seen_item_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "job"("id") ON DELETE CASCADE ON UPDATE CASCADE;

