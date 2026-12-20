-- CreateEnum
CREATE TYPE "user_role" AS ENUM ('administrator', 'user');

-- AlterTable
ALTER TABLE "user" ADD COLUMN "role" "user_role" NOT NULL DEFAULT 'user';

-- the account the hub had so far is its administrator; accounts switched off before stay plain ones
UPDATE "user" SET "role" = 'administrator' WHERE "deleted_at" IS NULL;

-- CreateTable
CREATE TABLE "module_user_setting" (
    "user_id" UUID NOT NULL,
    "module_slug" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "module_user_setting_pkey" PRIMARY KEY ("user_id","module_slug","key")
);

-- CreateTable
CREATE TABLE "module_user_secret" (
    "user_id" UUID NOT NULL,
    "module_slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sealed" TEXT NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "module_user_secret_pkey" PRIMARY KEY ("user_id","module_slug","name")
);

-- CreateTable
CREATE TABLE "user_setting" (
    "user_id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "user_setting_pkey" PRIMARY KEY ("user_id","key")
);

-- AddForeignKey
ALTER TABLE "module_user_setting" ADD CONSTRAINT "module_user_setting_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "module_user_secret" ADD CONSTRAINT "module_user_secret_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_setting" ADD CONSTRAINT "user_setting_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- every module setting saved so far is a personal one: no manifest could mark one as the installation's yet
INSERT INTO "module_user_setting" ("user_id", "module_slug", "key", "value", "updated_at")
SELECT u."id", s."module_slug", s."key", s."value", s."updated_at"
FROM "module_setting" s, "user" u WHERE u."role" = 'administrator';
DELETE FROM "module_setting" WHERE EXISTS (SELECT 1 FROM "user" WHERE "role" = 'administrator');

INSERT INTO "module_user_secret" ("user_id", "module_slug", "name", "sealed", "updated_at")
SELECT u."id", s."module_slug", s."name", s."sealed", s."updated_at"
FROM "module_secret" s, "user" u WHERE u."role" = 'administrator';
DELETE FROM "module_secret" WHERE EXISTS (SELECT 1 FROM "user" WHERE "role" = 'administrator');

-- the choices that were one person's all along move out of the facts about the installation
INSERT INTO "user_setting" ("user_id", "key", "value", "updated_at")
SELECT u."id", s."key", s."value", s."updated_at"
FROM "app_setting" s, "user" u
WHERE u."role" = 'administrator' AND s."key" IN ('ai.disabled', 'voice_replies', 'telegram', 'telegram.blocked');
DELETE FROM "app_setting" WHERE "key" IN ('ai.disabled', 'voice_replies', 'telegram', 'telegram.blocked');

-- DropIndex
DROP INDEX "scheduled_fire_source_key_key";

-- CreateIndex
CREATE UNIQUE INDEX "scheduled_fire_user_id_source_key_key" ON "scheduled_fire"("user_id", "source", "key");

-- AlterTable
ALTER TABLE "app_log" ADD COLUMN "user_id" UUID;
