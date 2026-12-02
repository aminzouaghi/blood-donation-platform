-- AlterTable
ALTER TABLE "request_alerts" ADD COLUMN "read_at" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "donor_responses" ADD COLUMN "phone_disclosed_at" TIMESTAMP(3);
