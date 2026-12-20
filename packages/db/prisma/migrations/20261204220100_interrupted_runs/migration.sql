ALTER TYPE "agent_run_status" ADD VALUE 'interrupted';

ALTER TABLE "agent_run"
  ADD COLUMN "heartbeat_at" TIMESTAMPTZ(3),
  ADD COLUMN "telegram_waits" BOOLEAN NOT NULL DEFAULT false;
