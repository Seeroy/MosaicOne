-- projects of chats: instruction, model and mode shared by their chats, plus a knowledge base of artifacts
CREATE TABLE "project" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "user_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "instruction" TEXT NOT NULL DEFAULT '',
    "mode" "conversation_mode" NOT NULL DEFAULT 'hub',
    "provider_id" UUID,
    "model" TEXT,
    "model_detected" JSONB,
    "pinned" BOOLEAN NOT NULL DEFAULT false,
    "memory_path" TEXT NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "project_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "project_artifact" (
    "project_id" UUID NOT NULL,
    "artifact_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "project_artifact_pkey" PRIMARY KEY ("project_id","artifact_id")
);

ALTER TABLE "conversation" ADD COLUMN "project_id" UUID;

-- the main conversation and the conversations of jobs are never in a project
ALTER TABLE "conversation" ADD CONSTRAINT "conversation_project_only_chat" CHECK ("project_id" IS NULL OR "kind" = 'chat');

CREATE UNIQUE INDEX "project_user_id_memory_path_key" ON "project"("user_id", "memory_path");
CREATE INDEX "project_user_id_deleted_at_updated_at_idx" ON "project"("user_id", "deleted_at", "updated_at" DESC);
CREATE INDEX "project_artifact_user_id_project_id_idx" ON "project_artifact"("user_id", "project_id");
CREATE INDEX "project_artifact_artifact_id_idx" ON "project_artifact"("artifact_id");
CREATE INDEX "conversation_project_id_idx" ON "conversation"("project_id");

ALTER TABLE "project" ADD CONSTRAINT "project_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "project_artifact" ADD CONSTRAINT "project_artifact_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "project_artifact" ADD CONSTRAINT "project_artifact_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "project_artifact" ADD CONSTRAINT "project_artifact_artifact_id_fkey" FOREIGN KEY ("artifact_id") REFERENCES "artifact"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "conversation" ADD CONSTRAINT "conversation_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "project"("id") ON DELETE SET NULL ON UPDATE CASCADE;
