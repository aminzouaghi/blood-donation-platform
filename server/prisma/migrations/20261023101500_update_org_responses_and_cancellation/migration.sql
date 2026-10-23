-- AlterEnum
BEGIN;
CREATE TYPE "OrgResponseStatus_new" AS ENUM ('OFFERED', 'RESERVED', 'CONFIRMED', 'EXPIRED', 'REJECTED');
ALTER TABLE "org_responses" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "org_responses" ALTER COLUMN "status" TYPE "OrgResponseStatus_new" USING ("status"::text::"OrgResponseStatus_new");
ALTER TYPE "OrgResponseStatus" RENAME TO "OrgResponseStatus_old";
ALTER TYPE "OrgResponseStatus_new" RENAME TO "OrgResponseStatus";
DROP TYPE "OrgResponseStatus_old";
ALTER TABLE "org_responses" ALTER COLUMN "status" SET DEFAULT 'OFFERED';
COMMIT;

-- AlterTable
ALTER TABLE "blood_requests" ADD COLUMN "cancellation_reason" TEXT,
ADD COLUMN "cancelled_at" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "org_responses" ADD COLUMN "reserved_at" TIMESTAMP(3),
ADD COLUMN "expires_at" TIMESTAMP(3),
ADD COLUMN "confirmed_at" TIMESTAMP(3);
