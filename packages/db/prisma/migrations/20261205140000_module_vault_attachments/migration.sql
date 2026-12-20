-- CreateTable
CREATE TABLE "module_vault" (
    "user_id" UUID NOT NULL,
    "module_slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sealed" TEXT NOT NULL,
    "revision" UUID NOT NULL DEFAULT gen_random_uuid(),
    "lease_id" UUID,
    "lease_until" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "module_vault_pkey" PRIMARY KEY ("user_id","module_slug","name")
);

-- CreateTable
CREATE TABLE "module_attachment" (
    "user_id" UUID NOT NULL,
    "module_slug" TEXT NOT NULL,
    "artifact_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "module_attachment_pkey" PRIMARY KEY ("user_id","module_slug","artifact_id")
);

-- CreateIndex
CREATE INDEX "module_attachment_artifact_id_idx" ON "module_attachment"("artifact_id");

-- AddForeignKey
ALTER TABLE "module_vault" ADD CONSTRAINT "module_vault_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "module_attachment" ADD CONSTRAINT "module_attachment_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "module_attachment" ADD CONSTRAINT "module_attachment_artifact_id_fkey" FOREIGN KEY ("artifact_id") REFERENCES "artifact"("id") ON DELETE CASCADE ON UPDATE CASCADE;
