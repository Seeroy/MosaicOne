-- when a key was saved without anything that could prove it
ALTER TABLE "ai_provider" ADD COLUMN "key_unverified_at" TIMESTAMPTZ(3);

-- the owner's own prices may be in roubles, and recognition is priced by the minute
ALTER TABLE "ai_assignment"
  ADD COLUMN "price_currency" TEXT NOT NULL DEFAULT 'USD' CHECK ("price_currency" IN ('USD', 'RUB')),
  ADD COLUMN "price_per_minute" DECIMAL(14, 6);
