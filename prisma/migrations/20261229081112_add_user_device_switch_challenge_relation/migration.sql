-- AlterTable
ALTER TABLE "UserLoginOtp" ADD COLUMN     "deviceInfo" JSONB;

-- CreateTable
CREATE TABLE "DeviceSwitchChallenge" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "currentDeviceId" TEXT NOT NULL,
    "newDeviceId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DeviceSwitchChallenge_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DeviceSwitchChallenge_tokenHash_key" ON "DeviceSwitchChallenge"("tokenHash");

-- CreateIndex
CREATE INDEX "DeviceSwitchChallenge_userId_idx" ON "DeviceSwitchChallenge"("userId");

-- CreateIndex
CREATE INDEX "DeviceSwitchChallenge_expiresAt_idx" ON "DeviceSwitchChallenge"("expiresAt");

-- AddForeignKey
ALTER TABLE "DeviceSwitchChallenge" ADD CONSTRAINT "DeviceSwitchChallenge_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
