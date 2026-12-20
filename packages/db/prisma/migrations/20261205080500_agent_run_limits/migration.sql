CREATE TYPE "plan_approval" AS ENUM ('soft', 'always');

ALTER TABLE "user"
  ADD COLUMN "plan_approval" "plan_approval" NOT NULL DEFAULT 'soft';

-- null: an answer in a chat has no cost limit of its own
ALTER TABLE "budget_limit"
  ADD COLUMN "run_rub" DECIMAL(14, 2);

-- cards of one step of a run are offered together
ALTER TABLE "tool_call"
  ADD COLUMN "step" INTEGER NOT NULL DEFAULT 0;
