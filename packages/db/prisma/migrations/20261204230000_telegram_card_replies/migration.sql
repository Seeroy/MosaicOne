-- A reply to the message of a card asks for the call to be made again
ALTER TABLE "telegram_run_message" ADD COLUMN "tool_call_id" UUID;
