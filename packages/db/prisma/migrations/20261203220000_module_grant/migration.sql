-- CreateTable
CREATE TABLE "module_grant" (
    "package_id" UUID NOT NULL,
    "permission" TEXT NOT NULL,
    "publisher_key" TEXT,
    "hosts" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "granted_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "module_grant_pkey" PRIMARY KEY ("package_id","permission")
);

-- AddForeignKey
ALTER TABLE "module_grant" ADD CONSTRAINT "module_grant_package_id_fkey" FOREIGN KEY ("package_id") REFERENCES "module_package"("id") ON DELETE CASCADE ON UPDATE CASCADE;
