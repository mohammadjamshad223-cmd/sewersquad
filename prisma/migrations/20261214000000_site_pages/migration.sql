-- Website pages published from the admin or by SEO bots through the API.
CREATE TABLE "SitePage" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "metaTitle" TEXT,
    "metaDescription" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "faqs" JSONB NOT NULL DEFAULT '[]',
    "heroImage" TEXT,
    "cta" TEXT,
    "published" BOOLEAN NOT NULL DEFAULT true,
    "publishedAt" TIMESTAMP(3),
    "source" TEXT NOT NULL DEFAULT 'admin',
    "createdById" UUID,
    "updatedById" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SitePage_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SitePage_slug_key" ON "SitePage"("slug");
CREATE INDEX "SitePage_published_publishedAt_idx" ON "SitePage"("published", "publishedAt");

-- Permission to publish website pages: owners and admins.
INSERT INTO "Permission" ("id", "key", "description", "group") VALUES
  (gen_random_uuid(), 'website.publish', 'Publish and edit pages on the public website', 'Website')
ON CONFLICT ("key") DO NOTHING;
INSERT INTO "RolePermission" ("id", "roleId", "permissionId")
SELECT gen_random_uuid(), r."id", p."id" FROM "Role" r CROSS JOIN "Permission" p
WHERE r."key" IN ('super_admin', 'admin') AND p."key" = 'website.publish'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
