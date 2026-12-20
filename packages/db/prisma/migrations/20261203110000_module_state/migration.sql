-- CreateTable
CREATE TABLE "module_kv" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "user_id" UUID NOT NULL,
    "module_slug" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "module_kv_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "module_setting" (
    "module_slug" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "module_setting_pkey" PRIMARY KEY ("module_slug","key")
);

-- CreateTable
CREATE TABLE "module_secret" (
    "module_slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sealed" TEXT NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "module_secret_pkey" PRIMARY KEY ("module_slug","name")
);

-- CreateIndex
CREATE UNIQUE INDEX "module_kv_user_id_module_slug_key_key" ON "module_kv"("user_id", "module_slug", "key");

-- AddForeignKey
ALTER TABLE "module_kv" ADD CONSTRAINT "module_kv_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
