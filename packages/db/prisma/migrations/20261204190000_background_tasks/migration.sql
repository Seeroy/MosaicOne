-- CreateEnum
CREATE TYPE "background_task_status" AS ENUM ('active', 'paused', 'done', 'stopped');

-- CreateTable
CREATE TABLE "background_task" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "user_id" UUID NOT NULL,
    "conversation_id" UUID NOT NULL,
    "work_conversation_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "goal" TEXT NOT NULL,
    "done_when" TEXT NOT NULL,
    "notes" TEXT NOT NULL DEFAULT '',
    "summary" TEXT NOT NULL DEFAULT '',
    "status" "background_task_status" NOT NULL DEFAULT 'active',
    "reason" TEXT,
    "confirmation_level" "confirmation_level" NOT NULL DEFAULT 'ask',
    "brought_in" BOOLEAN NOT NULL DEFAULT false,
    "budget_rub" DECIMAL(14,2) NOT NULL,
    "time_limit_minutes" INTEGER NOT NULL,
    "max_runs" INTEGER NOT NULL,
    "report_every_minutes" INTEGER NOT NULL,
    "deadline_at" TIMESTAMPTZ(3) NOT NULL,
    "paused_at" TIMESTAMPTZ(3),
    "runs" INTEGER NOT NULL DEFAULT 0,
    "stalled_runs" INTEGER NOT NULL DEFAULT 0,
    "failed_runs" INTEGER NOT NULL DEFAULT 0,
    "steps_done" INTEGER NOT NULL DEFAULT 0,
    "steps_total" INTEGER NOT NULL DEFAULT 0,
    "steps_reported" INTEGER NOT NULL DEFAULT 0,
    "reported_at" TIMESTAMPTZ(3),
    "run_id" UUID,
    "leased_at" TIMESTAMPTZ(3),
    "next_run_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "input_seen_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "waiting_calls" UUID[] DEFAULT ARRAY[]::UUID[],
    "claimed_done" BOOLEAN NOT NULL DEFAULT false,
    "telegram_message_id" INTEGER,
    "telegram_shown" TEXT,
    "finished_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "background_task_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "background_task_work_conversation_id_key" ON "background_task"("work_conversation_id");

-- CreateIndex
CREATE INDEX "background_task_user_id_status_idx" ON "background_task"("user_id", "status");

-- CreateIndex
CREATE INDEX "background_task_conversation_id_idx" ON "background_task"("conversation_id");

-- CreateIndex
CREATE INDEX "background_task_status_next_run_at_idx" ON "background_task"("status", "next_run_at");

-- AddForeignKey
ALTER TABLE "background_task" ADD CONSTRAINT "background_task_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "background_task" ADD CONSTRAINT "background_task_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "conversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "background_task" ADD CONSTRAINT "background_task_work_conversation_id_fkey" FOREIGN KEY ("work_conversation_id") REFERENCES "conversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
