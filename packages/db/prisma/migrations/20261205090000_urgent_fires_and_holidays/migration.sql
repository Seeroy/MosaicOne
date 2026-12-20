-- an explicit reminder passes quiet hours and focus without becoming a critical notice
ALTER TABLE "scheduled_fire" ADD COLUMN "urgent" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "notification" ADD COLUMN "urgent" BOOLEAN NOT NULL DEFAULT false;

-- weekday rules that skip the days off of the production calendar
ALTER TABLE "scheduled_fire" ADD COLUMN "skip_holidays" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "job" ADD COLUMN "skip_holidays" BOOLEAN NOT NULL DEFAULT true;
