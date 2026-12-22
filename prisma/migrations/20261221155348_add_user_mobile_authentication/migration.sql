-- CreateTable
CREATE TABLE "UserLoginOtp" (
    "id" TEXT NOT NULL,
    "countryCode" TEXT NOT NULL,
    "mobile" TEXT NOT NULL,
    "otpHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "verifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserLoginOtp_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "UserLoginOtp_countryCode_mobile_idx" ON "UserLoginOtp"("countryCode", "mobile");

-- CreateIndex
CREATE INDEX "UserLoginOtp_expiresAt_idx" ON "UserLoginOtp"("expiresAt");

-- CreateIndex
CREATE INDEX "UserLoginOtp_createdAt_idx" ON "UserLoginOtp"("createdAt");
