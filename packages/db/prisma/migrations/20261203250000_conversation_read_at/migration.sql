-- when the owner last saw a conversation; what is already there counts as seen
ALTER TABLE "conversation" ADD COLUMN "read_at" TIMESTAMPTZ(3);
UPDATE "conversation" SET "read_at" = now();
