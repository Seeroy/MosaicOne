-- CreateEnum
CREATE TYPE "module_trust" AS ENUM ('builtin', 'trusted', 'isolated');

-- CreateEnum
CREATE TYPE "module_status" AS ENUM ('installed', 'active', 'disabled', 'error');

-- CreateTable
CREATE TABLE "module_package" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "module_id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "manifest" JSONB NOT NULL,
    "sha256" TEXT NOT NULL,
    "trust" "module_trust" NOT NULL,
    "status" "module_status" NOT NULL DEFAULT 'installed',
    "last_error" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "module_package_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "module_package_module_id_key" ON "module_package"("module_id");

-- CreateIndex
CREATE UNIQUE INDEX "module_package_slug_key" ON "module_package"("slug");
