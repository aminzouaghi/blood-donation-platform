-- Align Prisma migrations with CHECK constraints defined in server/prisma/schema.sql

ALTER TABLE "blood_stock"
  ADD CONSTRAINT "chk_units_available_positive" CHECK ("units_available" >= 0);

ALTER TABLE "blood_requests"
  ADD CONSTRAINT "chk_units_needed_positive" CHECK ("units_needed" > 0);

ALTER TABLE "blood_requests"
  ADD CONSTRAINT "chk_units_confirmed_valid" CHECK ("units_confirmed" >= 0 AND "units_confirmed" <= "units_needed");

ALTER TABLE "blood_requests"
  ADD CONSTRAINT "chk_current_round_range" CHECK ("current_round" BETWEEN 1 AND 4);

ALTER TABLE "org_responses"
  ADD CONSTRAINT "chk_units_offered_positive" CHECK ("units_offered" > 0);

ALTER TABLE "donations"
  ADD CONSTRAINT "chk_units_donated_positive" CHECK ("units" > 0);
