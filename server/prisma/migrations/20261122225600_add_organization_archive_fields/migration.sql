-- AlterTable
ALTER TABLE "organizations" ADD COLUMN     "archive_reason" VARCHAR(300),
ADD COLUMN     "archived_at" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "organizations_archived_at_idx" ON "organizations"("archived_at");
