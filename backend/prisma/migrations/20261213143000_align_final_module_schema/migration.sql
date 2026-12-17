ALTER TABLE "User"
ADD COLUMN "businessName" TEXT;

ALTER TYPE "ReservationStatus" ADD VALUE IF NOT EXISTS 'ACTION_REQUIRED';
ALTER TYPE "ReservationStatus" ADD VALUE IF NOT EXISTS 'ROLLED_OVER';

CREATE TYPE "IssueCategory" AS ENUM (
  'BRUISED_OR_SPOILED',
  'FEWER_CRATES',
  'WRONG_CROP',
  'OTHER'
);

ALTER TABLE "Batch"
ADD COLUMN "pricePerUnit" DECIMAL(12, 2) NOT NULL DEFAULT 0,
ADD COLUMN "reservationsPaused" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "BatchOrder"
ADD COLUMN "unitPriceAtReservation" DECIMAL(12, 2) NOT NULL DEFAULT 0,
ADD COLUMN "totalPrice" DECIMAL(12, 2) NOT NULL DEFAULT 0,
ADD COLUMN "replacedReservationId" TEXT;

CREATE UNIQUE INDEX "BatchOrder_replacedReservationId_key"
ON "BatchOrder"("replacedReservationId");

ALTER TABLE "BatchOrder"
ADD CONSTRAINT "BatchOrder_replacedReservationId_fkey"
FOREIGN KEY ("replacedReservationId")
REFERENCES "BatchOrder"("id")
ON DELETE SET NULL
ON UPDATE CASCADE;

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

CREATE INDEX "ReservationStatusEvent_batchOrderId_createdAt_idx"
ON "ReservationStatusEvent"("batchOrderId", "createdAt");

ALTER TABLE "ReservationStatusEvent"
ADD CONSTRAINT "ReservationStatusEvent_batchOrderId_fkey"
FOREIGN KEY ("batchOrderId")
REFERENCES "BatchOrder"("id")
ON DELETE RESTRICT
ON UPDATE CASCADE;

ALTER TABLE "ReservationStatusEvent"
ADD CONSTRAINT "ReservationStatusEvent_changedById_fkey"
FOREIGN KEY ("changedById")
REFERENCES "User"("id")
ON DELETE SET NULL
ON UPDATE CASCADE;

ALTER TABLE "DeliveryIssue"
ADD COLUMN "category" "IssueCategory" NOT NULL DEFAULT 'OTHER',
ADD COLUMN "affectedQuantity" DECIMAL(12, 2) NOT NULL DEFAULT 0,
ALTER COLUMN "description" DROP NOT NULL;

CREATE TYPE "OtpPurpose" AS ENUM (
  'PHONE_VERIFICATION',
  'PASSWORD_RESET'
);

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

CREATE INDEX "OtpCode_userId_purpose_idx"
ON "OtpCode"("userId", "purpose");

CREATE INDEX "OtpCode_expiresAt_idx"
ON "OtpCode"("expiresAt");

ALTER TABLE "OtpCode"
ADD CONSTRAINT "OtpCode_userId_fkey"
FOREIGN KEY ("userId")
REFERENCES "User"("id")
ON DELETE CASCADE
ON UPDATE CASCADE;

DROP TABLE "AuthOtp";
DROP TYPE "AuthOtpPurpose";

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

CREATE UNIQUE INDEX "CoordinatorInvite_tokenHash_key"
ON "CoordinatorInvite"("tokenHash");

CREATE UNIQUE INDEX "CoordinatorInvite_acceptedUserId_key"
ON "CoordinatorInvite"("acceptedUserId");

CREATE INDEX "CoordinatorInvite_phoneNumber_idx"
ON "CoordinatorInvite"("phoneNumber");

CREATE INDEX "CoordinatorInvite_expiresAt_idx"
ON "CoordinatorInvite"("expiresAt");

ALTER TABLE "CoordinatorInvite"
ADD CONSTRAINT "CoordinatorInvite_invitedById_fkey"
FOREIGN KEY ("invitedById")
REFERENCES "User"("id")
ON DELETE RESTRICT
ON UPDATE CASCADE;

ALTER TABLE "CoordinatorInvite"
ADD CONSTRAINT "CoordinatorInvite_acceptedUserId_fkey"
FOREIGN KEY ("acceptedUserId")
REFERENCES "User"("id")
ON DELETE SET NULL
ON UPDATE CASCADE;

DROP TABLE "Invitation";
