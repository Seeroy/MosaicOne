-- AlterTable
ALTER TABLE "conversation" ADD COLUMN     "plan" JSONB;

-- CreateTable
CREATE TABLE "memory_file" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "user_id" UUID NOT NULL,
    "path" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "always_in_context" BOOLEAN NOT NULL DEFAULT false,
    "deleted_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "memory_file_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "memory_file_version" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "user_id" UUID NOT NULL,
    "file_id" UUID NOT NULL,
    "content" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "memory_file_version_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "memory_file_user_id_path_key" ON "memory_file"("user_id", "path");

-- CreateIndex
CREATE INDEX "memory_file_version_file_id_id_idx" ON "memory_file_version"("file_id", "id");

-- AddForeignKey
ALTER TABLE "memory_file" ADD CONSTRAINT "memory_file_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "memory_file_version" ADD CONSTRAINT "memory_file_version_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "memory_file_version" ADD CONSTRAINT "memory_file_version_file_id_fkey" FOREIGN KEY ("file_id") REFERENCES "memory_file"("id") ON DELETE CASCADE ON UPDATE CASCADE;
