-- the owner asks to hear about changes an editor makes inside what was shared (ADR-0079, M4b)
ALTER TABLE "share_grant" ADD COLUMN "notify_owner" BOOLEAN NOT NULL DEFAULT false;
