-- CreateEnum
CREATE TYPE "ai_provider_kind" AS ENUM ('openai', 'deepseek', 'openrouter', 'gptunnel', 'custom');

-- CreateEnum
CREATE TYPE "ai_role_key" AS ENUM ('chat', 'fast', 'vision', 'voice');

-- CreateEnum
CREATE TYPE "conversation_kind" AS ENUM ('main', 'chat', 'job');

-- CreateEnum
CREATE TYPE "conversation_mode" AS ENUM ('hub', 'memory', 'clean');

-- CreateEnum
CREATE TYPE "message_role" AS ENUM ('user', 'assistant');

-- CreateEnum
CREATE TYPE "agent_run_status" AS ENUM ('queued', 'running', 'awaiting_confirmation', 'completed', 'failed', 'stopped');

-- CreateEnum
CREATE TYPE "tool_call_status" AS ENUM ('pending', 'ok', 'error', 'declined', 'expired', 'undone');

-- CreateTable
CREATE TABLE "ai_provider" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "user_id" UUID NOT NULL,
    "kind" "ai_provider_kind" NOT NULL,
    "name" TEXT NOT NULL,
    "base_url" TEXT NOT NULL,
    "api_key_enc" TEXT NOT NULL,
    "options" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ai_provider_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_assignment" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "user_id" UUID NOT NULL,
    "role" "ai_role_key" NOT NULL,
    "provider_id" UUID NOT NULL,
    "model" TEXT NOT NULL,
    "detected" JSONB NOT NULL DEFAULT '{}',
    "overrides" JSONB NOT NULL DEFAULT '{}',
    "thinking" BOOLEAN,
    "price_input_per_m" DECIMAL(14,6),
    "price_cached_per_m" DECIMAL(14,6),
    "price_output_per_m" DECIMAL(14,6),
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ai_assignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_usage" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "user_id" UUID NOT NULL,
    "provider_id" UUID,
    "role" "ai_role_key" NOT NULL,
    "model" TEXT NOT NULL,
    "prompt_tokens" INTEGER NOT NULL,
    "cached_tokens" INTEGER NOT NULL,
    "completion_tokens" INTEGER NOT NULL,
    "reasoning_tokens" INTEGER NOT NULL,
    "cost_usd" DECIMAL(18,8),
    "billed" DECIMAL(18,8),
    "billed_unit" TEXT,
    "cost_rub" DECIMAL(18,8),
    "source" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_usage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exchange_rate" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "currency" TEXT NOT NULL,
    "per_usd" DECIMAL(14,6) NOT NULL,
    "fetched_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exchange_rate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conversation" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "user_id" UUID NOT NULL,
    "kind" "conversation_kind" NOT NULL,
    "mode" "conversation_mode" NOT NULL DEFAULT 'hub',
    "title" TEXT,
    "archived_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "conversation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "message" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "user_id" UUID NOT NULL,
    "conversation_id" UUID NOT NULL,
    "role" "message_role" NOT NULL,
    "channel" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "parts" JSONB NOT NULL DEFAULT '[]',
    "run_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "message_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "agent_run" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "user_id" UUID NOT NULL,
    "conversation_id" UUID NOT NULL,
    "trigger_message_id" UUID NOT NULL,
    "status" "agent_run_status" NOT NULL DEFAULT 'queued',
    "steps" INTEGER NOT NULL DEFAULT 0,
    "error_code" TEXT,
    "error_params" JSONB,
    "error_detail" TEXT,
    "usage" JSONB,
    "started_at" TIMESTAMPTZ(3),
    "finished_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "agent_run_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tool_call" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "user_id" UUID NOT NULL,
    "run_id" UUID NOT NULL,
    "call_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "input" JSONB NOT NULL,
    "output" JSONB,
    "status" "tool_call_status" NOT NULL,
    "preview" JSONB,
    "error" TEXT,
    "reversible" BOOLEAN NOT NULL DEFAULT false,
    "undo_until" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decided_at" TIMESTAMPTZ(3),

    CONSTRAINT "tool_call_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ai_provider_user_id_idx" ON "ai_provider"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "ai_assignment_user_id_role_key" ON "ai_assignment"("user_id", "role");

-- CreateIndex
CREATE INDEX "ai_usage_user_id_created_at_idx" ON "ai_usage"("user_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "ai_usage_source_idx" ON "ai_usage"("source");

-- CreateIndex
CREATE INDEX "exchange_rate_currency_fetched_at_idx" ON "exchange_rate"("currency", "fetched_at" DESC);

-- CreateIndex
CREATE INDEX "conversation_user_id_kind_updated_at_idx" ON "conversation"("user_id", "kind", "updated_at" DESC);

-- CreateIndex
CREATE INDEX "message_conversation_id_id_idx" ON "message"("conversation_id", "id");

-- CreateIndex
CREATE INDEX "agent_run_conversation_id_created_at_idx" ON "agent_run"("conversation_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "agent_run_user_id_status_idx" ON "agent_run"("user_id", "status");

-- CreateIndex
CREATE INDEX "tool_call_run_id_created_at_idx" ON "tool_call"("run_id", "created_at");

-- CreateIndex
CREATE INDEX "tool_call_user_id_status_idx" ON "tool_call"("user_id", "status");

-- AddForeignKey
ALTER TABLE "ai_provider" ADD CONSTRAINT "ai_provider_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_assignment" ADD CONSTRAINT "ai_assignment_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_assignment" ADD CONSTRAINT "ai_assignment_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "ai_provider"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_usage" ADD CONSTRAINT "ai_usage_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversation" ADD CONSTRAINT "conversation_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message" ADD CONSTRAINT "message_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message" ADD CONSTRAINT "message_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "conversation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_run" ADD CONSTRAINT "agent_run_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_run" ADD CONSTRAINT "agent_run_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "conversation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tool_call" ADD CONSTRAINT "tool_call_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tool_call" ADD CONSTRAINT "tool_call_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "agent_run"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- one main conversation per owner (ADR-0012)
CREATE UNIQUE INDEX "conversation_one_main_per_user" ON "conversation" ("user_id") WHERE "kind" = 'main';
