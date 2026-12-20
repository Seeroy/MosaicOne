-- the line the owner reads about a call of the agent, worded when it was made
ALTER TABLE "tool_call"
  ADD COLUMN "title" TEXT NOT NULL DEFAULT '';
