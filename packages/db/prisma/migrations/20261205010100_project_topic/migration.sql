-- the Telegram topic of a project and the chat the topic talks to
ALTER TABLE "project" ADD COLUMN "topic_thread_id" INTEGER,
ADD COLUMN "topic_conversation_id" UUID;

CREATE UNIQUE INDEX "project_user_id_topic_thread_id_key" ON "project"("user_id", "topic_thread_id");
