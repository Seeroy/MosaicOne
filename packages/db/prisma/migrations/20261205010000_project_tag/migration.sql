-- the tag that brings records of modules into the knowledge base of a project
ALTER TABLE "project" ADD COLUMN "tag" TEXT NOT NULL DEFAULT '';
