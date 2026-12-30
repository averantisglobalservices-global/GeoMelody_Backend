-- AlterTable
ALTER TABLE "user_subscription_plans" ADD COLUMN     "planTypeId" UUID;

-- CreateTable
CREATE TABLE "plan_types" (
    "id" UUID NOT NULL,
    "planType" VARCHAR(100) NOT NULL,
    "deviceLimit" INTEGER NOT NULL,
    "status" INTEGER NOT NULL DEFAULT 1,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "plan_types_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "plan_types_status_idx" ON "plan_types"("status");

-- CreateIndex
CREATE INDEX "plan_types_sortOrder_idx" ON "plan_types"("sortOrder");

-- CreateIndex
CREATE INDEX "user_subscription_plans_planTypeId_idx" ON "user_subscription_plans"("planTypeId");

-- AddForeignKey
ALTER TABLE "user_subscription_plans" ADD CONSTRAINT "user_subscription_plans_planTypeId_fkey" FOREIGN KEY ("planTypeId") REFERENCES "plan_types"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
