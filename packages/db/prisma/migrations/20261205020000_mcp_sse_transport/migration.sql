-- remote MCP servers that only speak the older SSE transport (ADR-0062)
ALTER TYPE "mcp_transport" ADD VALUE 'sse' BEFORE 'stdio';
