-- CreateEnum
CREATE TYPE "automation_run_status" AS ENUM ('running', 'completed', 'failed', 'skipped');

-- AlterTable
ALTER TABLE "app_log" ADD COLUMN     "run_id" TEXT;

-- CreateTable
CREATE TABLE "automation_run" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "user_id" UUID NOT NULL,
    "source" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "trigger" TEXT NOT NULL,
    "status" "automation_run_status" NOT NULL DEFAULT 'running',
    "reason" TEXT,
    "error" TEXT,
    "started_at" TIMESTAMPTZ(3),
    "finished_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "automation_run_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "automation_run_user_id_created_at_idx" ON "automation_run"("user_id", "created_at" DESC);

-- AddForeignKey
ALTER TABLE "automation_run" ADD CONSTRAINT "automation_run_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
