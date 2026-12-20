-- Delivery of an answer to Telegram survives a restart, and an edited question is answered anew
ALTER TABLE "agent_run"
  ADD COLUMN "telegram_shown" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "telegram_message_id" INTEGER,
  ADD COLUMN "superseded_by" UUID;
