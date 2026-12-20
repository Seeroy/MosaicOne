-- CreateTable
CREATE TABLE "telegram_stranger" (
    "telegram_id" BIGINT NOT NULL,
    "username" TEXT,
    "name" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 1,
    "first_seen_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_seen_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "telegram_stranger_pkey" PRIMARY KEY ("telegram_id")
);

-- CreateIndex
CREATE INDEX "telegram_stranger_last_seen_at_idx" ON "telegram_stranger"("last_seen_at" DESC);
