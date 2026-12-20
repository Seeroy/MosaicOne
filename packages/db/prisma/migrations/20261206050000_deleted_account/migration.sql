-- CreateTable
CREATE TABLE "deleted_account" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "account_id" UUID NOT NULL,
    "role" "user_role" NOT NULL,
    "by" TEXT NOT NULL,
    "by_id" UUID,
    "account_since" TIMESTAMPTZ(3) NOT NULL,
    "counts" JSONB NOT NULL DEFAULT '{}',
    "deleted_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "deleted_account_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "deleted_account_account_id_key" ON "deleted_account"("account_id");

-- CreateIndex
CREATE INDEX "deleted_account_deleted_at_idx" ON "deleted_account"("deleted_at" DESC);
