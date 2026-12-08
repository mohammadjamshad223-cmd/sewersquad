-- AlterTable
ALTER TABLE "Vehicle" ADD COLUMN     "lastBattery" INTEGER,
ADD COLUMN     "lastFixAt" TIMESTAMP(3),
ADD COLUMN     "lastLat" DOUBLE PRECISION,
ADD COLUMN     "lastLng" DOUBLE PRECISION,
ADD COLUMN     "lastSpeedMph" INTEGER,
ADD COLUMN     "trackiDeviceId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Vehicle_trackiDeviceId_key" ON "Vehicle"("trackiDeviceId");

