-- one notification per key of a source, with buttons, edited in place in Telegram
ALTER TABLE "notification" ADD COLUMN "dedupe_key" TEXT;
ALTER TABLE "notification" ADD COLUMN "actions" JSONB;
ALTER TABLE "notification" ADD COLUMN "telegram_message_id" BIGINT;

CREATE UNIQUE INDEX "notification_user_id_source_dedupe_key_key" ON "notification"("user_id", "source", "dedupe_key");

CREATE TABLE "notification_hold" (
    "user_id" UUID NOT NULL,
    "source" TEXT NOT NULL,
    "until" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "notification_hold_pkey" PRIMARY KEY ("user_id","source")
);

ALTER TABLE "notification_hold" ADD CONSTRAINT "notification_hold_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
