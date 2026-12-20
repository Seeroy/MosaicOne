-- the search index below needs trigram operators; the dev template has them, a bare database does not
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- CreateTable
CREATE TABLE "artifact" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "user_id" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "language" TEXT,
    "source" TEXT NOT NULL,
    "source_ref" TEXT,
    "conversation_id" UUID,
    "message_id" UUID,
    "job_run_id" UUID,
    "module_id" TEXT,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "pinned" BOOLEAN NOT NULL DEFAULT false,
    "current_version_id" UUID,
    "current_n" INTEGER NOT NULL DEFAULT 0,
    "size" INTEGER NOT NULL DEFAULT 0,
    "search_text" TEXT NOT NULL DEFAULT '',
    "deleted_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "artifact_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "artifact_version" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "user_id" UUID NOT NULL,
    "artifact_id" UUID NOT NULL,
    "n" INTEGER NOT NULL,
    "storage_key" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "text_content" TEXT,
    "created_by" TEXT NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "artifact_version_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "artifact_user_id_deleted_at_updated_at_idx" ON "artifact"("user_id", "deleted_at", "updated_at" DESC);

-- CreateIndex
CREATE INDEX "artifact_user_id_kind_idx" ON "artifact"("user_id", "kind");

-- CreateIndex
CREATE INDEX "artifact_conversation_id_idx" ON "artifact"("conversation_id");

-- CreateIndex
CREATE INDEX "artifact_search_text_idx" ON "artifact" USING GIN ("search_text" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "artifact_version_user_id_idx" ON "artifact_version"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "artifact_version_artifact_id_n_key" ON "artifact_version"("artifact_id", "n");

-- AddForeignKey
ALTER TABLE "artifact" ADD CONSTRAINT "artifact_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "artifact_version" ADD CONSTRAINT "artifact_version_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "artifact_version" ADD CONSTRAINT "artifact_version_artifact_id_fkey" FOREIGN KEY ("artifact_id") REFERENCES "artifact"("id") ON DELETE CASCADE ON UPDATE CASCADE;

