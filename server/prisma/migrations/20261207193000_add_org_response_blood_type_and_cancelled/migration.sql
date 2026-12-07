-- AlterEnum
ALTER TYPE "OrgResponseStatus" ADD VALUE 'CANCELLED';

-- AlterTable
ALTER TABLE "org_responses" ADD COLUMN "blood_type" "BloodType" NOT NULL;

-- CreateIndex
CREATE INDEX "org_responses_organization_id_blood_type_status_expires_at_idx" ON "org_responses"("organization_id", "blood_type", "status", "expires_at");
