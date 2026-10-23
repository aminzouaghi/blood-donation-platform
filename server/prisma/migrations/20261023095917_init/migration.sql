-- CreateEnum
CREATE TYPE "Role" AS ENUM ('SUPER_ADMIN', 'ORG_MANAGER', 'ORG_STAFF', 'DONOR');

-- CreateEnum
CREATE TYPE "OrganizationType" AS ENUM ('HOSPITAL', 'CTS');

-- CreateEnum
CREATE TYPE "BloodType" AS ENUM ('A_POS', 'A_NEG', 'B_POS', 'B_NEG', 'AB_POS', 'AB_NEG', 'O_POS', 'O_NEG');

-- CreateEnum
CREATE TYPE "UrgencyLevel" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');

-- CreateEnum
CREATE TYPE "CompatibilityMode" AS ENUM ('COMPATIBLE', 'EXACT');

-- CreateEnum
CREATE TYPE "RequestStatus" AS ENUM ('OPEN', 'FULFILLED', 'CLOSED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "RecipientType" AS ENUM ('ORGANIZATION', 'DONOR');

-- CreateEnum
CREATE TYPE "OrgResponseStatus" AS ENUM ('OFFERED', 'ACCEPTED', 'REJECTED', 'COLLECTED');

-- CreateEnum
CREATE TYPE "DonorResponseStatus" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED');

-- CreateTable
CREATE TABLE "wilayas" (
    "code" INTEGER NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "name_ar" VARCHAR(100) NOT NULL,

    CONSTRAINT "wilayas_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "wilaya_neighbors" (
    "wilaya_code" INTEGER NOT NULL,
    "neighbor_code" INTEGER NOT NULL,

    CONSTRAINT "wilaya_neighbors_pkey" PRIMARY KEY ("wilaya_code","neighbor_code")
);

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "role" "Role" NOT NULL,
    "organization_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organizations" (
    "id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "type" "OrganizationType" NOT NULL,
    "wilaya_code" INTEGER NOT NULL,
    "lat" DOUBLE PRECISION NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "phone" VARCHAR(50) NOT NULL,
    "is_verified" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organizations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "donors" (
    "user_id" UUID NOT NULL,
    "blood_type" "BloodType" NOT NULL,
    "wilaya_code" INTEGER NOT NULL,
    "lat" DOUBLE PRECISION NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "phone" VARCHAR(50) NOT NULL,
    "is_available" BOOLEAN NOT NULL DEFAULT true,
    "last_donation_date" DATE,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "donors_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "blood_stock" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "blood_type" "BloodType" NOT NULL,
    "units_available" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "blood_stock_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "blood_requests" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "blood_type" "BloodType" NOT NULL,
    "units_needed" INTEGER NOT NULL,
    "units_confirmed" INTEGER NOT NULL DEFAULT 0,
    "urgency" "UrgencyLevel" NOT NULL,
    "compatibility_mode" "CompatibilityMode" NOT NULL DEFAULT 'COMPATIBLE',
    "status" "RequestStatus" NOT NULL DEFAULT 'OPEN',
    "current_round" INTEGER NOT NULL DEFAULT 1,
    "current_radius_km" DOUBLE PRECISION NOT NULL DEFAULT 20.0,
    "round_started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "blood_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "request_alerts" (
    "id" UUID NOT NULL,
    "request_id" UUID NOT NULL,
    "round" INTEGER NOT NULL,
    "recipient_type" "RecipientType" NOT NULL,
    "recipient_id" UUID NOT NULL,
    "sent_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "request_alerts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "org_responses" (
    "id" UUID NOT NULL,
    "request_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "units_offered" INTEGER NOT NULL,
    "status" "OrgResponseStatus" NOT NULL DEFAULT 'OFFERED',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "org_responses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "donor_responses" (
    "id" UUID NOT NULL,
    "request_id" UUID NOT NULL,
    "donor_id" UUID NOT NULL,
    "status" "DonorResponseStatus" NOT NULL DEFAULT 'PENDING',
    "responded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "donor_responses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "donations" (
    "id" UUID NOT NULL,
    "donor_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "request_id" UUID,
    "units" INTEGER NOT NULL DEFAULT 1,
    "donated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "confirmed_by" UUID NOT NULL,

    CONSTRAINT "donations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "app_settings" (
    "key" VARCHAR(100) NOT NULL,
    "value" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "app_settings_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL,
    "actor_user_id" UUID,
    "entity_name" VARCHAR(50) NOT NULL,
    "entity_id" UUID NOT NULL,
    "action" VARCHAR(50) NOT NULL,
    "old_values" JSONB,
    "new_values" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_organization_id_idx" ON "users"("organization_id");

-- CreateIndex
CREATE INDEX "users_role_idx" ON "users"("role");

-- CreateIndex
CREATE INDEX "organizations_lat_lng_idx" ON "organizations"("lat", "lng");

-- CreateIndex
CREATE INDEX "organizations_wilaya_code_idx" ON "organizations"("wilaya_code");

-- CreateIndex
CREATE INDEX "organizations_is_verified_idx" ON "organizations"("is_verified");

-- CreateIndex
CREATE INDEX "donors_lat_lng_idx" ON "donors"("lat", "lng");

-- CreateIndex
CREATE INDEX "donors_blood_type_is_available_idx" ON "donors"("blood_type", "is_available");

-- CreateIndex
CREATE INDEX "donors_wilaya_code_idx" ON "donors"("wilaya_code");

-- CreateIndex
CREATE INDEX "blood_stock_blood_type_units_available_idx" ON "blood_stock"("blood_type", "units_available");

-- CreateIndex
CREATE UNIQUE INDEX "blood_stock_organization_id_blood_type_key" ON "blood_stock"("organization_id", "blood_type");

-- CreateIndex
CREATE INDEX "blood_requests_status_urgency_idx" ON "blood_requests"("status", "urgency");

-- CreateIndex
CREATE INDEX "blood_requests_organization_id_idx" ON "blood_requests"("organization_id");

-- CreateIndex
CREATE INDEX "request_alerts_recipient_id_recipient_type_idx" ON "request_alerts"("recipient_id", "recipient_type");

-- CreateIndex
CREATE UNIQUE INDEX "request_alerts_request_id_recipient_type_recipient_id_key" ON "request_alerts"("request_id", "recipient_type", "recipient_id");

-- CreateIndex
CREATE UNIQUE INDEX "org_responses_request_id_organization_id_key" ON "org_responses"("request_id", "organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "donor_responses_request_id_donor_id_key" ON "donor_responses"("request_id", "donor_id");

-- CreateIndex
CREATE INDEX "donations_donor_id_idx" ON "donations"("donor_id");

-- CreateIndex
CREATE INDEX "donations_organization_id_idx" ON "donations"("organization_id");

-- CreateIndex
CREATE INDEX "donations_request_id_idx" ON "donations"("request_id");

-- CreateIndex
CREATE INDEX "audit_logs_entity_name_entity_id_idx" ON "audit_logs"("entity_name", "entity_id");

-- CreateIndex
CREATE INDEX "audit_logs_actor_user_id_idx" ON "audit_logs"("actor_user_id");

-- AddForeignKey
ALTER TABLE "wilaya_neighbors" ADD CONSTRAINT "wilaya_neighbors_wilaya_code_fkey" FOREIGN KEY ("wilaya_code") REFERENCES "wilayas"("code") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wilaya_neighbors" ADD CONSTRAINT "wilaya_neighbors_neighbor_code_fkey" FOREIGN KEY ("neighbor_code") REFERENCES "wilayas"("code") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organizations" ADD CONSTRAINT "organizations_wilaya_code_fkey" FOREIGN KEY ("wilaya_code") REFERENCES "wilayas"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "donors" ADD CONSTRAINT "donors_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "donors" ADD CONSTRAINT "donors_wilaya_code_fkey" FOREIGN KEY ("wilaya_code") REFERENCES "wilayas"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "blood_stock" ADD CONSTRAINT "blood_stock_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "blood_requests" ADD CONSTRAINT "blood_requests_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "request_alerts" ADD CONSTRAINT "request_alerts_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "blood_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "org_responses" ADD CONSTRAINT "org_responses_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "blood_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "org_responses" ADD CONSTRAINT "org_responses_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "donor_responses" ADD CONSTRAINT "donor_responses_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "blood_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "donor_responses" ADD CONSTRAINT "donor_responses_donor_id_fkey" FOREIGN KEY ("donor_id") REFERENCES "donors"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "donations" ADD CONSTRAINT "donations_donor_id_fkey" FOREIGN KEY ("donor_id") REFERENCES "donors"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "donations" ADD CONSTRAINT "donations_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "donations" ADD CONSTRAINT "donations_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "blood_requests"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "donations" ADD CONSTRAINT "donations_confirmed_by_fkey" FOREIGN KEY ("confirmed_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
