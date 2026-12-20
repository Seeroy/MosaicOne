CREATE TYPE "calendar_exception_kind" AS ENUM ('cancelled', 'modified');

-- AlterTable
ALTER TABLE "scheduled_fire" ADD COLUMN     "exdates" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateTable
CREATE TABLE "calendar" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "user_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "color" TEXT NOT NULL DEFAULT 'amber',
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "calendar_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "calendar_event" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "user_id" UUID NOT NULL,
    "calendar_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "notes" TEXT NOT NULL DEFAULT '',
    "location" TEXT NOT NULL DEFAULT '',
    "all_day" BOOLEAN NOT NULL DEFAULT false,
    "start_local" TEXT NOT NULL,
    "end_local" TEXT NOT NULL,
    "time_zone" TEXT NOT NULL,
    "starts_at" TIMESTAMPTZ(3) NOT NULL,
    "ends_at" TIMESTAMPTZ(3) NOT NULL,
    "rrule" TEXT,
    "series_ends_at" TIMESTAMPTZ(3),
    "busy" BOOLEAN NOT NULL DEFAULT true,
    "reminders" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "ref" JSONB,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "calendar_event_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "calendar_event_exception" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "user_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "original_local" TEXT NOT NULL,
    "kind" "calendar_exception_kind" NOT NULL,
    "title" TEXT,
    "notes" TEXT,
    "location" TEXT,
    "start_local" TEXT,
    "end_local" TEXT,
    "starts_at" TIMESTAMPTZ(3),
    "ends_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "calendar_event_exception_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "calendar_setting" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "user_id" UUID NOT NULL,
    "data" JSONB NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "calendar_setting_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "calendar_user_id_created_at_idx" ON "calendar"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "calendar_event_user_id_starts_at_idx" ON "calendar_event"("user_id", "starts_at");

-- CreateIndex
CREATE INDEX "calendar_event_calendar_id_idx" ON "calendar_event"("calendar_id");

-- CreateIndex
CREATE UNIQUE INDEX "calendar_event_exception_event_id_original_local_key" ON "calendar_event_exception"("event_id", "original_local");

-- CreateIndex
CREATE UNIQUE INDEX "calendar_setting_user_id_key" ON "calendar_setting"("user_id");

-- AddForeignKey
ALTER TABLE "calendar" ADD CONSTRAINT "calendar_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "calendar_event" ADD CONSTRAINT "calendar_event_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "calendar_event" ADD CONSTRAINT "calendar_event_calendar_id_fkey" FOREIGN KEY ("calendar_id") REFERENCES "calendar"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "calendar_event_exception" ADD CONSTRAINT "calendar_event_exception_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "calendar_event_exception" ADD CONSTRAINT "calendar_event_exception_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "calendar_event"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "calendar_setting" ADD CONSTRAINT "calendar_setting_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

