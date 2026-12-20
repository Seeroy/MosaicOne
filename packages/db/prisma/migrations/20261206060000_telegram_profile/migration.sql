-- AlterTable
ALTER TABLE "user" ADD COLUMN     "first_name" TEXT,
ADD COLUMN     "last_name" TEXT,
ADD COLUMN     "name_edited" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "profile_from_telegram" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "profile_synced_at" TIMESTAMPTZ(3),
ADD COLUMN     "avatar_hash" TEXT,
ADD COLUMN     "avatar_mime" TEXT;
