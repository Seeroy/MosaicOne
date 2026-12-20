-- switching an account off is blocking it now, nothing of a person is deleted by it
ALTER TABLE "user" RENAME COLUMN "deleted_at" TO "blocked_at";
ALTER TABLE "user" ADD COLUMN "display_name" TEXT,
ADD COLUMN "username" TEXT,
ADD COLUMN "invite_id" UUID;

-- CreateTable
CREATE TABLE "invite" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "user_id" UUID NOT NULL,
    "label" TEXT NOT NULL DEFAULT '',
    "prefix" TEXT NOT NULL,
    "code_hash" TEXT NOT NULL,
    "max_uses" INTEGER NOT NULL,
    "uses" INTEGER NOT NULL DEFAULT 0,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "revoked_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "invite_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "invite_code_hash_key" ON "invite"("code_hash");

-- CreateIndex
CREATE INDEX "invite_user_id_created_at_idx" ON "invite"("user_id", "created_at" DESC);

-- requests live five minutes and the old ones cannot be answered the new way
DELETE FROM "login_challenge";

ALTER TABLE "login_challenge" DROP CONSTRAINT "login_challenge_user_id_fkey";
ALTER TABLE "login_challenge" ALTER COLUMN "user_id" DROP NOT NULL,
ADD COLUMN "link_hash" TEXT NOT NULL,
ADD COLUMN "attempts" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE UNIQUE INDEX "login_challenge_link_hash_key" ON "login_challenge"("link_hash");

-- AddForeignKey
ALTER TABLE "login_challenge" ADD CONSTRAINT "login_challenge_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invite" ADD CONSTRAINT "invite_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user" ADD CONSTRAINT "user_invite_id_fkey" FOREIGN KEY ("invite_id") REFERENCES "invite"("id") ON DELETE SET NULL ON UPDATE CASCADE;
