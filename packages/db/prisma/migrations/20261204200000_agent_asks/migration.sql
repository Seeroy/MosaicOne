-- CreateEnum
CREATE TYPE "agent_ask_kind" AS ENUM ('follow_up', 'missing', 'evening', 'hint');

-- CreateEnum
CREATE TYPE "agent_ask_status" AS ENUM ('open', 'working', 'ready', 'done', 'declined', 'muted', 'expired');

-- CreateTable
CREATE TABLE "agent_ask" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "user_id" UUID NOT NULL,
    "kind" "agent_ask_kind" NOT NULL,
    "key" TEXT NOT NULL,
    "module_slug" TEXT,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL DEFAULT '',
    "payload" JSONB NOT NULL,
    "status" "agent_ask_status" NOT NULL DEFAULT 'open',
    "error" TEXT,
    "answered_in" TEXT,
    "message_ids" BIGINT[] DEFAULT ARRAY[]::BIGINT[],
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decided_at" TIMESTAMPTZ(3),

    CONSTRAINT "agent_ask_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ask_setting" (
    "user_id" UUID NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "follow_ups" BOOLEAN NOT NULL DEFAULT true,
    "missing" BOOLEAN NOT NULL DEFAULT true,
    "hints" BOOLEAN NOT NULL DEFAULT true,
    "evening" BOOLEAN NOT NULL DEFAULT false,
    "evening_time" TEXT NOT NULL DEFAULT '21:00',
    "daily_limit" INTEGER NOT NULL DEFAULT 3,
    "muted_modules" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "muted_keys" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ask_setting_pkey" PRIMARY KEY ("user_id")
);

-- CreateIndex
CREATE INDEX "agent_ask_user_id_status_created_at_idx" ON "agent_ask"("user_id", "status", "created_at" DESC);

-- CreateIndex
CREATE INDEX "agent_ask_user_id_created_at_idx" ON "agent_ask"("user_id", "created_at" DESC);

-- AddForeignKey
ALTER TABLE "agent_ask" ADD CONSTRAINT "agent_ask_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ask_setting" ADD CONSTRAINT "ask_setting_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
