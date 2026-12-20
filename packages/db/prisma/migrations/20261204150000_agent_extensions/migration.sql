-- CreateEnum
CREATE TYPE "mcp_transport" AS ENUM ('http', 'stdio');

-- CreateEnum
CREATE TYPE "mcp_server_status" AS ENUM ('new', 'ready', 'error', 'needs_keys', 'needs_auth');

-- CreateTable
CREATE TABLE "mcp_server" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "user_id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "transport" "mcp_transport" NOT NULL,
    "url" TEXT,
    "command" TEXT,
    "args" TEXT[],
    "registry_name" TEXT,
    "version" TEXT,
    "fields" JSONB NOT NULL,
    "values" TEXT,
    "oauth" TEXT,
    "oauth_state" TEXT,
    "oauth_state_at" TIMESTAMPTZ(3),
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "ask_before_write" BOOLEAN NOT NULL DEFAULT true,
    "status" "mcp_server_status" NOT NULL DEFAULT 'new',
    "last_error" TEXT,
    "tools" JSONB NOT NULL,
    "checked_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "mcp_server_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "agent_skill" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "user_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "license" TEXT,
    "source" JSONB NOT NULL,
    "fields" JSONB NOT NULL,
    "values" TEXT,
    "files" JSONB NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "agent_skill_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "mcp_server_oauth_state_key" ON "mcp_server"("oauth_state");

-- CreateIndex
CREATE UNIQUE INDEX "mcp_server_user_id_key_key" ON "mcp_server"("user_id", "key");

-- CreateIndex
CREATE UNIQUE INDEX "agent_skill_user_id_name_key" ON "agent_skill"("user_id", "name");

-- AddForeignKey
ALTER TABLE "mcp_server" ADD CONSTRAINT "mcp_server_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_skill" ADD CONSTRAINT "agent_skill_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

