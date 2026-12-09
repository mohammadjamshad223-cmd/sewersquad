-- A manifest entered by mistake (e.g. under a duplicate customer) is voided, never deleted.
ALTER TYPE "ManifestStatus" ADD VALUE 'VOIDED';
ALTER TABLE "Manifest" ADD COLUMN "voidedAt" TIMESTAMP(3), ADD COLUMN "voidReason" TEXT;
