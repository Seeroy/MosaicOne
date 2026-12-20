-- AlterTable
ALTER TABLE "conversation" ADD COLUMN     "tool_groups" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "conversation_part" ADD COLUMN     "tool_groups" TEXT[] DEFAULT ARRAY[]::TEXT[];
