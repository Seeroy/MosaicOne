-- AlterTable
ALTER TABLE "invite" ADD COLUMN "rights" JSONB,
ADD COLUMN "profile_name" TEXT;

-- CreateTable
CREATE TABLE "account_rights" (
    "user_id" UUID NOT NULL,
    "rights" JSONB NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "account_rights_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "rights_profile" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "user_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "rights" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "rights_profile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_shared_charge" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "user_id" UUID NOT NULL,
    "provider_id" UUID NOT NULL,
    "rub" DECIMAL(18,8) NOT NULL,
    "open" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_shared_charge_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ai_shared_charge_user_id_created_at_idx" ON "ai_shared_charge"("user_id", "created_at" DESC);

-- AddForeignKey
ALTER TABLE "account_rights" ADD CONSTRAINT "account_rights_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rights_profile" ADD CONSTRAINT "rights_profile_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_shared_charge" ADD CONSTRAINT "ai_shared_charge_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
