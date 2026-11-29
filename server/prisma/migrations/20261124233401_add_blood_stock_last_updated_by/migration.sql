-- AlterTable
ALTER TABLE "blood_stock" ADD COLUMN     "last_updated_by_user_id" UUID;

-- AddForeignKey
ALTER TABLE "blood_stock" ADD CONSTRAINT "blood_stock_last_updated_by_user_id_fkey" FOREIGN KEY ("last_updated_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
