-- AlterTable
ALTER TABLE "agent_run" ADD COLUMN     "context" JSONB,
ADD COLUMN     "fallback" JSONB,
ADD COLUMN     "model" TEXT,
ADD COLUMN     "provider_id" UUID;

-- AlterTable
ALTER TABLE "ai_provider" ADD COLUMN     "max_concurrent" INTEGER,
ADD COLUMN     "requests_per_minute" INTEGER;

-- AlterTable
ALTER TABLE "conversation" ADD COLUMN     "model" TEXT,
ADD COLUMN     "model_detected" JSONB,
ADD COLUMN     "provider_id" UUID,
ADD COLUMN     "summary" TEXT,
ADD COLUMN     "summary_up_to" UUID,
ADD COLUMN     "thinking" BOOLEAN,
ADD COLUMN     "title_auto" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "web_search" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "ai_fallback" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "user_id" UUID NOT NULL,
    "role" "ai_role_key" NOT NULL,
    "position" INTEGER NOT NULL,
    "provider_id" UUID NOT NULL,
    "model" TEXT NOT NULL,
    "detected" JSONB NOT NULL DEFAULT '{}',

    CONSTRAINT "ai_fallback_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ai_fallback_user_id_role_position_key" ON "ai_fallback"("user_id", "role", "position");

-- CreateIndex
CREATE INDEX "message_text_idx" ON "message" USING GIN ("text" gin_trgm_ops);

-- AddForeignKey
ALTER TABLE "ai_fallback" ADD CONSTRAINT "ai_fallback_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_fallback" ADD CONSTRAINT "ai_fallback_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "ai_provider"("id") ON DELETE CASCADE ON UPDATE CASCADE;
