-- CreateEnum
CREATE TYPE "CallOutcome" AS ENUM ('NOT_CALLED', 'ANSWERED', 'NO_ANSWER', 'VOICEMAIL', 'CALL_BACK', 'INTERESTED', 'NOT_INTERESTED', 'WRONG_NUMBER');

-- CreateTable
CREATE TABLE "CallList" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "notes" TEXT,
    "source" TEXT NOT NULL DEFAULT 'manual',
    "createdById" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "archivedAt" TIMESTAMP(3),

    CONSTRAINT "CallList_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CallListEntry" (
    "id" UUID NOT NULL,
    "listId" UUID NOT NULL,
    "businessName" TEXT NOT NULL,
    "contactName" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "address" TEXT,
    "website" TEXT,
    "notes" TEXT,
    "outcome" "CallOutcome" NOT NULL DEFAULT 'NOT_CALLED',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastCalledAt" TIMESTAMP(3),
    "lastCalledById" UUID,
    "followUpOn" DATE,
    "leadId" UUID,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CallListEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CallAttempt" (
    "id" UUID NOT NULL,
    "entryId" UUID NOT NULL,
    "outcome" "CallOutcome" NOT NULL,
    "note" TEXT,
    "actorId" UUID,
    "calledAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CallAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CallList_createdAt_idx" ON "CallList"("createdAt");

-- CreateIndex
CREATE INDEX "CallListEntry_listId_sortOrder_idx" ON "CallListEntry"("listId", "sortOrder");

-- CreateIndex
CREATE INDEX "CallListEntry_outcome_idx" ON "CallListEntry"("outcome");

-- CreateIndex
CREATE INDEX "CallAttempt_entryId_calledAt_idx" ON "CallAttempt"("entryId", "calledAt");

-- AddForeignKey
ALTER TABLE "CallListEntry" ADD CONSTRAINT "CallListEntry_listId_fkey" FOREIGN KEY ("listId") REFERENCES "CallList"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CallAttempt" ADD CONSTRAINT "CallAttempt_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "CallListEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

