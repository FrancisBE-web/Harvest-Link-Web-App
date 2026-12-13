/*
  Warnings:

  - A unique constraint covering the columns `[replacedReservationId]` on the table `BatchOrder` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `pricePerUnit` to the `Batch` table without a default value. This is not possible if the table is not empty.
  - Added the required column `totalPrice` to the `BatchOrder` table without a default value. This is not possible if the table is not empty.
  - Added the required column `unitPriceAtReservation` to the `BatchOrder` table without a default value. This is not possible if the table is not empty.
  - Added the required column `affectedQuantity` to the `DeliveryIssue` table without a default value. This is not possible if the table is not empty.
  - Added the required column `category` to the `DeliveryIssue` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "IssueCategory" AS ENUM ('BRUISED_OR_SPOILED', 'FEWER_CRATES', 'WRONG_CROP', 'OTHER');

-- CreateEnum
CREATE TYPE "OtpPurpose" AS ENUM ('PHONE_VERIFICATION', 'PASSWORD_RESET');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ReservationStatus" ADD VALUE 'ACTION_REQUIRED';
ALTER TYPE "ReservationStatus" ADD VALUE 'ROLLED_OVER';

-- AlterTable
ALTER TABLE "Batch" ADD COLUMN     "pricePerUnit" DECIMAL(12,2) NOT NULL,
ADD COLUMN     "reservationsPaused" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "BatchOrder" ADD COLUMN     "replacedReservationId" TEXT,
ADD COLUMN     "totalPrice" DECIMAL(12,2) NOT NULL,
ADD COLUMN     "unitPriceAtReservation" DECIMAL(12,2) NOT NULL;

-- AlterTable
ALTER TABLE "DeliveryIssue" ADD COLUMN     "affectedQuantity" DECIMAL(12,2) NOT NULL,
ADD COLUMN     "category" "IssueCategory" NOT NULL,
ALTER COLUMN "description" DROP NOT NULL;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "businessName" TEXT;

-- CreateTable
CREATE TABLE "ReservationStatusEvent" (
    "id" TEXT NOT NULL,
    "batchOrderId" TEXT NOT NULL,
    "previousStatus" "ReservationStatus",
    "newStatus" "ReservationStatus" NOT NULL,
    "note" TEXT,
    "changedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReservationStatusEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OtpCode" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "purpose" "OtpPurpose" NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "consumedAt" TIMESTAMP(3),
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OtpCode_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CoordinatorInvite" (
    "id" TEXT NOT NULL,
    "phoneNumber" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "invitedById" TEXT NOT NULL,
    "acceptedUserId" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "acceptedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CoordinatorInvite_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ReservationStatusEvent_batchOrderId_createdAt_idx" ON "ReservationStatusEvent"("batchOrderId", "createdAt");

-- CreateIndex
CREATE INDEX "OtpCode_userId_purpose_idx" ON "OtpCode"("userId", "purpose");

-- CreateIndex
CREATE INDEX "OtpCode_expiresAt_idx" ON "OtpCode"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "CoordinatorInvite_tokenHash_key" ON "CoordinatorInvite"("tokenHash");

-- CreateIndex
CREATE UNIQUE INDEX "CoordinatorInvite_acceptedUserId_key" ON "CoordinatorInvite"("acceptedUserId");

-- CreateIndex
CREATE INDEX "CoordinatorInvite_phoneNumber_idx" ON "CoordinatorInvite"("phoneNumber");

-- CreateIndex
CREATE INDEX "CoordinatorInvite_expiresAt_idx" ON "CoordinatorInvite"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "BatchOrder_replacedReservationId_key" ON "BatchOrder"("replacedReservationId");

-- AddForeignKey
ALTER TABLE "BatchOrder" ADD CONSTRAINT "BatchOrder_replacedReservationId_fkey" FOREIGN KEY ("replacedReservationId") REFERENCES "BatchOrder"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReservationStatusEvent" ADD CONSTRAINT "ReservationStatusEvent_batchOrderId_fkey" FOREIGN KEY ("batchOrderId") REFERENCES "BatchOrder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReservationStatusEvent" ADD CONSTRAINT "ReservationStatusEvent_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OtpCode" ADD CONSTRAINT "OtpCode_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoordinatorInvite" ADD CONSTRAINT "CoordinatorInvite_invitedById_fkey" FOREIGN KEY ("invitedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoordinatorInvite" ADD CONSTRAINT "CoordinatorInvite_acceptedUserId_fkey" FOREIGN KEY ("acceptedUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
