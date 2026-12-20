-- the provider kind becomes free text: modules contribute kinds of their own (ADR-0022); existing rows keep their value
ALTER TABLE "ai_provider" ALTER COLUMN "kind" TYPE TEXT USING "kind"::text;

DROP TYPE "ai_provider_kind";
