-- the connection check of an MCP server runs in the worker (ADR-0062)
ALTER TABLE "mcp_server"
  ADD COLUMN "check_id" UUID,
  ADD COLUMN "check_queued_at" TIMESTAMPTZ(3),
  ADD COLUMN "problem" JSONB;
