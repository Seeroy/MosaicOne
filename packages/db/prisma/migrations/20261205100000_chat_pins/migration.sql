-- A chat the owner keeps at the top of the list (docs/spec.md 6.2)
ALTER TABLE "conversation" ADD COLUMN "pinned_at" TIMESTAMPTZ(3);
