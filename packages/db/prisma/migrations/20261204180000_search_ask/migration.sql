-- a role of its own for questions to the search, and what the owner keeps from its model (ADR-0050)
ALTER TYPE "ai_role_key" ADD VALUE 'search' AFTER 'fast';

-- CreateTable
CREATE TABLE "search_setting" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "user_id" UUID NOT NULL,
    "hidden" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "search_setting_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "search_setting_user_id_key" ON "search_setting"("user_id");

-- AddForeignKey
ALTER TABLE "search_setting" ADD CONSTRAINT "search_setting_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
