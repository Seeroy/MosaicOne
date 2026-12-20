-- Memory files become `document` artifacts of the Memory collection (ADR-0016, ADR-0018, ADR-0029). Ids are kept, so
-- the "Undo" of a past run still finds its version. Everything is one transaction and the old tables are dropped only
-- after the copy has been checked
BEGIN;

ALTER TABLE "artifact"
  ADD COLUMN "memory_path" TEXT,
  ADD COLUMN "always_in_context" BOOLEAN NOT NULL DEFAULT false;

CREATE UNIQUE INDEX "artifact_user_id_memory_path_key" ON "artifact"("user_id", "memory_path");

INSERT INTO "artifact" (
  "id", "user_id", "kind", "title", "mime", "source", "memory_path", "always_in_context",
  "deleted_at", "created_at", "updated_at"
)
SELECT
  f."id", f."user_id", 'document', f."path", 'text/markdown',
  CASE
    WHEN first."source" LIKE 'agent%' THEN 'agent'
    WHEN first."source" LIKE 'module%' THEN 'module'
    ELSE 'owner'
  END,
  f."path", f."always_in_context", f."deleted_at", f."created_at", f."updated_at"
FROM "memory_file" f
LEFT JOIN LATERAL (
  SELECT v."source" FROM "memory_file_version" v WHERE v."file_id" = f."id" ORDER BY v."id" LIMIT 1
) first ON true;

-- the text of a memory version stays in Postgres: SQL cannot write to the object store, and memory must not need it
INSERT INTO "artifact_version" (
  "id", "user_id", "artifact_id", "n", "storage_key", "size", "sha256", "text_content", "created_by", "created_at"
)
SELECT
  v."id", v."user_id", v."file_id",
  row_number() OVER (PARTITION BY v."file_id" ORDER BY v."id"),
  'inline/' || v."id"::text,
  octet_length(convert_to(v."content", 'UTF8')),
  encode(sha256(convert_to(v."content", 'UTF8')), 'hex'),
  v."content", v."source", v."created_at"
FROM "memory_file_version" v;

-- a file whose text is not its newest version gets that text as one more version, so nothing is lost either way
INSERT INTO "artifact_version" (
  "id", "user_id", "artifact_id", "n", "storage_key", "size", "sha256", "text_content", "created_by", "created_at"
)
SELECT
  uuidv7(), f."user_id", f."id", COALESCE(latest."n", 0) + 1,
  'inline/' || uuidv7()::text,
  octet_length(convert_to(f."content", 'UTF8')),
  encode(sha256(convert_to(f."content", 'UTF8')), 'hex'),
  f."content", 'owner', f."updated_at"
FROM "memory_file" f
LEFT JOIN LATERAL (
  SELECT a."n", a."text_content" FROM "artifact_version" a
  WHERE a."artifact_id" = f."id" ORDER BY a."n" DESC LIMIT 1
) latest ON true
WHERE latest."n" IS NULL OR latest."text_content" IS DISTINCT FROM f."content";

UPDATE "artifact" a SET
  "current_version_id" = v."id",
  "current_n" = v."n",
  "size" = v."size",
  "search_text" = a."title" || E'\n' || v."text_content"
FROM (
  SELECT DISTINCT ON ("artifact_id") "artifact_id", "id", "n", "size", "text_content"
  FROM "artifact_version"
  ORDER BY "artifact_id", "n" DESC
) v
WHERE a."id" = v."artifact_id" AND a."memory_path" IS NOT NULL;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM "memory_file" f
    LEFT JOIN "artifact" a ON a."id" = f."id"
    LEFT JOIN "artifact_version" v ON v."id" = a."current_version_id"
    WHERE v."text_content" IS DISTINCT FROM f."content" OR a."memory_path" IS DISTINCT FROM f."path"
  ) OR EXISTS (
    SELECT 1 FROM "memory_file_version" m
    LEFT JOIN "artifact_version" v ON v."id" = m."id"
    WHERE v."text_content" IS DISTINCT FROM m."content"
  ) THEN
    RAISE EXCEPTION 'memory was not copied into artifacts completely';
  END IF;
END
$$;

DROP TABLE "memory_file_version";
DROP TABLE "memory_file";

COMMIT;
