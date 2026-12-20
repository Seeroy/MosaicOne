-- Rights of a token by section instead of one level (ADR-0026)
ALTER TABLE "api_token" ADD COLUMN "permissions" JSONB NOT NULL DEFAULT '{}';

-- A token limited to some modules keeps those modules and nothing of the core; an unlimited one keeps every section at
-- its level. Session-only routes are no section, so no token keeps them
UPDATE "api_token" SET "permissions" = CASE
  WHEN cardinality(COALESCE("modules", '{}')) > 0 THEN jsonb_build_object('modules', "level")
  ELSE jsonb_build_object(
    'modules', "level", 'chats', "level", 'memory', "level", 'artifacts', "level", 'calendar', "level",
    'jobs', "level", 'notifications', "level", 'journal', 'read', 'usage', "level", 'ai', "level",
    'settings', "level"
  )
END;

ALTER TABLE "api_token" DROP COLUMN "level";
