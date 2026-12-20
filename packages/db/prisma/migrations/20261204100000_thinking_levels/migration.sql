-- reasoning becomes a level: a switch or an effort; the old true and false keep their meaning
CREATE TYPE "thinking_level" AS ENUM ('off', 'on', 'low', 'medium', 'high');

ALTER TABLE "ai_assignment"
  ALTER COLUMN "thinking" TYPE "thinking_level"
  USING (CASE WHEN "thinking" THEN 'on' WHEN NOT "thinking" THEN 'off' END)::"thinking_level";

ALTER TABLE "conversation"
  ALTER COLUMN "thinking" TYPE "thinking_level"
  USING (CASE WHEN "thinking" THEN 'on' WHEN NOT "thinking" THEN 'off' END)::"thinking_level";
