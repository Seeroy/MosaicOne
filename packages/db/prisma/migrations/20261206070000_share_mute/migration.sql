-- CreateTable
CREATE TABLE "share_mute" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "recipient_id" UUID NOT NULL,
    "sender_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "share_mute_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "share_mute_two_accounts" CHECK ("recipient_id" <> "sender_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "share_mute_recipient_id_sender_id_key" ON "share_mute"("recipient_id", "sender_id");

-- CreateIndex
CREATE INDEX "share_mute_sender_id_idx" ON "share_mute"("sender_id");

-- AddForeignKey
ALTER TABLE "share_mute" ADD CONSTRAINT "share_mute_recipient_id_fkey" FOREIGN KEY ("recipient_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "share_mute" ADD CONSTRAINT "share_mute_sender_id_fkey" FOREIGN KEY ("sender_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
