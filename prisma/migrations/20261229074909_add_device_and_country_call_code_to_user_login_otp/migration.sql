-- AlterTable
ALTER TABLE "UserLoginOtp" ADD COLUMN     "countryCallCode" TEXT,
ADD COLUMN     "deviceId" TEXT;

-- CreateIndex
CREATE INDEX "UserLoginOtp_deviceId_idx" ON "UserLoginOtp"("deviceId");
