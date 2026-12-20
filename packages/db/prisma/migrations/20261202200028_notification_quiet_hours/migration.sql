-- AlterTable
ALTER TABLE "notification" ADD COLUMN     "critical" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "notification_setting" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "user_id" UUID NOT NULL,
    "quiet_enabled" BOOLEAN NOT NULL DEFAULT false,
    "quiet_from" TEXT NOT NULL DEFAULT '22:00',
    "quiet_to" TEXT NOT NULL DEFAULT '08:00',
    "focus_until" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "notification_setting_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "notification_setting_user_id_key" ON "notification_setting"("user_id");

-- AddForeignKey
ALTER TABLE "notification_setting" ADD CONSTRAINT "notification_setting_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
