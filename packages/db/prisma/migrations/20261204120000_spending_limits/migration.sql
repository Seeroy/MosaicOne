-- CreateTable
CREATE TABLE "spending_limit" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "user_id" UUID NOT NULL,
    "scope" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "daily_rub" DECIMAL(14,2),
    "period_rub" DECIMAL(14,2),
    "warned" JSONB NOT NULL DEFAULT '{}',
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "spending_limit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "spending_limit_user_id_scope_key_key" ON "spending_limit"("user_id", "scope", "key");

-- AddForeignKey
ALTER TABLE "spending_limit" ADD CONSTRAINT "spending_limit_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
