/*
  Warnings:

  - The `status` column on the `user_subscription_plans` table would be dropped and recreated. This will lead to data loss if there is data in the column.

*/
-- AlterTable
ALTER TABLE "user_subscription_plans" DROP COLUMN "status",
ADD COLUMN     "status" INTEGER NOT NULL DEFAULT 1;

-- CreateIndex
CREATE INDEX "user_subscription_plans_countryCode_status_idx" ON "user_subscription_plans"("countryCode", "status");
