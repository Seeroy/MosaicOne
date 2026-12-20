-- AlterTable
ALTER TABLE "module_draft" ADD COLUMN     "telegram_message_ids" BIGINT[] DEFAULT ARRAY[]::BIGINT[];
