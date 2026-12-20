-- CreateTable
CREATE TABLE "page_grant" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "user_id" UUID NOT NULL,
    "artifact_id" UUID NOT NULL,
    "version_id" UUID NOT NULL,
    "digest" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "page_grant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "page_state" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "user_id" UUID NOT NULL,
    "artifact_id" UUID NOT NULL,
    "scope" TEXT NOT NULL DEFAULT '',
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "bytes" INTEGER NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "page_state_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "page_grant_artifact_id_key" ON "page_grant"("artifact_id");

-- CreateIndex
CREATE INDEX "page_grant_user_id_idx" ON "page_grant"("user_id");

-- CreateIndex
CREATE INDEX "page_state_user_id_idx" ON "page_state"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "page_state_artifact_id_scope_key_key" ON "page_state"("artifact_id", "scope", "key");

-- AddForeignKey
ALTER TABLE "page_grant" ADD CONSTRAINT "page_grant_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "page_grant" ADD CONSTRAINT "page_grant_artifact_id_fkey" FOREIGN KEY ("artifact_id") REFERENCES "artifact"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "page_state" ADD CONSTRAINT "page_state_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "page_state" ADD CONSTRAINT "page_state_artifact_id_fkey" FOREIGN KEY ("artifact_id") REFERENCES "artifact"("id") ON DELETE CASCADE ON UPDATE CASCADE;
