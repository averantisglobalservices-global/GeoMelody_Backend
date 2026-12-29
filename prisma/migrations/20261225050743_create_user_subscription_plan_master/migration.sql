-- CreateEnum
CREATE TYPE "UserSubscriptionBillingInterval" AS ENUM ('MONTHLY', 'YEARLY');

-- CreateTable
CREATE TABLE "user_subscription_plans" (
    "id" UUID NOT NULL,
    "countryCode" VARCHAR(2) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "price" DECIMAL(10,2) NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "billingInterval" "UserSubscriptionBillingInterval" NOT NULL,
    "isRecommended" BOOLEAN NOT NULL DEFAULT false,
    "status" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "user_subscription_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_subscription_plan_features" (
    "id" UUID NOT NULL,
    "userSubscriptionPlanId" UUID NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_subscription_plan_features_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "user_subscription_plans_countryCode_status_idx" ON "user_subscription_plans"("countryCode", "status");

-- CreateIndex
CREATE INDEX "user_subscription_plans_countryCode_deletedAt_idx" ON "user_subscription_plans"("countryCode", "deletedAt");

-- CreateIndex
CREATE INDEX "user_subscription_plan_features_userSubscriptionPlanId_sort_idx" ON "user_subscription_plan_features"("userSubscriptionPlanId", "sortOrder");

-- AddForeignKey
ALTER TABLE "user_subscription_plan_features" ADD CONSTRAINT "user_subscription_plan_features_userSubscriptionPlanId_fkey" FOREIGN KEY ("userSubscriptionPlanId") REFERENCES "user_subscription_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;
