-- Pumpy conversations on the public website, kept so staff can follow up with visitors.
CREATE TABLE "WebsiteChat" (
    "id" UUID NOT NULL,
    "chatKey" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastMessageAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "page" TEXT,
    "ip" TEXT,
    "userAgent" TEXT,
    "turns" JSONB NOT NULL DEFAULT '[]',
    "messageCount" INTEGER NOT NULL DEFAULT 0,
    "estimates" JSONB NOT NULL DEFAULT '[]',
    "name" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "business" TEXT,
    "leadId" UUID,

    CONSTRAINT "WebsiteChat_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "WebsiteChat_chatKey_key" ON "WebsiteChat"("chatKey");
CREATE UNIQUE INDEX "WebsiteChat_leadId_key" ON "WebsiteChat"("leadId");
CREATE INDEX "WebsiteChat_lastMessageAt_idx" ON "WebsiteChat"("lastMessageAt");

ALTER TABLE "WebsiteChat" ADD CONSTRAINT "WebsiteChat_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE SET NULL ON UPDATE CASCADE;
