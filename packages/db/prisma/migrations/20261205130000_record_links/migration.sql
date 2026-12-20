-- CreateTable
CREATE TABLE "record_link" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "user_id" UUID NOT NULL,
    "a_type" TEXT NOT NULL,
    "a_id" TEXT NOT NULL,
    "b_type" TEXT NOT NULL,
    "b_id" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "record_link_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "record_link_user_id_a_type_a_id_b_type_b_id_key" ON "record_link"("user_id", "a_type", "a_id", "b_type", "b_id");

-- CreateIndex
CREATE INDEX "record_link_user_id_b_type_b_id_idx" ON "record_link"("user_id", "b_type", "b_id");

-- AddForeignKey
ALTER TABLE "record_link" ADD CONSTRAINT "record_link_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
