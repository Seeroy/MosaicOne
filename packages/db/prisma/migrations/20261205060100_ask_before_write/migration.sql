-- every write of the agent waits for a card, reversible ones too
ALTER TABLE "user"
  ADD COLUMN "ask_before_write" BOOLEAN NOT NULL DEFAULT false;
