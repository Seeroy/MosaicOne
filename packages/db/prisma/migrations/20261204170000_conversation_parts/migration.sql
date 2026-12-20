-- CreateEnum
CREATE TYPE "conversation_part_reason" AS ENUM ('silence', 'manual');

-- AlterTable
ALTER TABLE "user" ADD COLUMN     "new_part_after_hours" INTEGER DEFAULT 10;

-- AlterTable
ALTER TABLE "conversation" ADD COLUMN     "part_id" UUID,
ADD COLUMN     "part_since" TIMESTAMPTZ(3);

-- AlterTable
ALTER TABLE "message" ADD COLUMN     "part_id" UUID;

-- CreateTable
CREATE TABLE "conversation_part" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "user_id" UUID NOT NULL,
    "conversation_id" UUID NOT NULL,
    "previous_id" UUID,
    "reason" "conversation_part_reason" NOT NULL,
    "summary" TEXT,
    "summary_up_to" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "conversation_part_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "telegram_run_message" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "user_id" UUID NOT NULL,
    "chat_id" BIGINT NOT NULL,
    "message_id" INTEGER NOT NULL,
    "run_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "telegram_run_message_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "conversation_part_conversation_id_id_idx" ON "conversation_part"("conversation_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "telegram_run_message_chat_id_message_id_key" ON "telegram_run_message"("chat_id", "message_id");

-- CreateIndex
CREATE INDEX "telegram_run_message_run_id_idx" ON "telegram_run_message"("run_id");

-- CreateIndex
CREATE INDEX "message_conversation_id_part_id_id_idx" ON "message"("conversation_id", "part_id", "id");

-- AddForeignKey
ALTER TABLE "message" ADD CONSTRAINT "message_part_id_fkey" FOREIGN KEY ("part_id") REFERENCES "conversation_part"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversation_part" ADD CONSTRAINT "conversation_part_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversation_part" ADD CONSTRAINT "conversation_part_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "conversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "telegram_run_message" ADD CONSTRAINT "telegram_run_message_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "telegram_run_message" ADD CONSTRAINT "telegram_run_message_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "agent_run"("id") ON DELETE CASCADE ON UPDATE CASCADE;
