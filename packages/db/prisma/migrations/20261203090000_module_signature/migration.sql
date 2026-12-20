-- CreateEnum
CREATE TYPE "module_signature" AS ENUM ('signed', 'unsigned', 'invalid');

-- AlterTable
ALTER TABLE "module_package" ADD COLUMN     "publisher_key" TEXT,
ADD COLUMN     "signature" "module_signature" NOT NULL DEFAULT 'unsigned';
