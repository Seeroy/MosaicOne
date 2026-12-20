-- AlterTable
ALTER TABLE "ai_shared_charge" ADD COLUMN "tokens" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "storage_hold" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "user_id" UUID NOT NULL,
    "bytes" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "storage_hold_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "account_storage" (
    "user_id" UUID NOT NULL,
    "module_bytes" BIGINT NOT NULL,
    "measured_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "account_storage_pkey" PRIMARY KEY ("user_id")
);

-- CreateIndex
CREATE INDEX "storage_hold_user_id_idx" ON "storage_hold"("user_id");

-- AddForeignKey
ALTER TABLE "storage_hold" ADD CONSTRAINT "storage_hold_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account_storage" ADD CONSTRAINT "account_storage_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "agent_run" ADD COLUMN "waiting" BOOLEAN NOT NULL DEFAULT false;
