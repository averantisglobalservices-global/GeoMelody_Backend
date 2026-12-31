/*
  Warnings:

  - You are about to drop the column `billingInterval` on the `user_subscription_plans` table. All the data in the column will be lost.

*/
-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "UserSubscriptionBillingInterval" ADD VALUE 'QUARTERLY';
ALTER TYPE "UserSubscriptionBillingInterval" ADD VALUE 'HALF_YEARLY';

-- AlterTable
ALTER TABLE "user_subscription_plans" DROP COLUMN "billingInterval";

-- CreateTable
CREATE TABLE "user_subscription_plan_billing_intervals" (
    "id" UUID NOT NULL,
    "userSubscriptionPlanId" UUID NOT NULL,
    "billingInterval" "UserSubscriptionBillingInterval" NOT NULL,
    "currentPrice" DECIMAL(10,2) NOT NULL,
    "discountPercent" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "discountPrice" DECIMAL(10,2) NOT NULL,
    "userSavePrice" DECIMAL(10,2) NOT NULL,
    "perMonthPrice" DECIMAL(10,2) NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_subscription_plan_billing_intervals_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "user_subscription_plan_billing_intervals_userSubscriptionPl_idx" ON "user_subscription_plan_billing_intervals"("userSubscriptionPlanId");

-- CreateIndex
CREATE UNIQUE INDEX "user_subscription_plan_billing_intervals_userSubscriptionPl_key" ON "user_subscription_plan_billing_intervals"("userSubscriptionPlanId", "billingInterval");

-- AddForeignKey
ALTER TABLE "user_subscription_plan_billing_intervals" ADD CONSTRAINT "user_subscription_plan_billing_intervals_userSubscriptionP_fkey" FOREIGN KEY ("userSubscriptionPlanId") REFERENCES "user_subscription_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;
