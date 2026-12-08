-- Per-waste-type disposal prices, and the three disposal sites Sewer Squad uses.
ALTER TABLE "DisposalFacility" ADD COLUMN "ratesByWaste" JSONB;

-- Liquid Environmental Solutions: grease $0.185/gal; grit and lint (only accepted here) $0.29/gal.
INSERT INTO "DisposalFacility" ("id", "name", "addressLine1", "city", "state", "postalCode", "phone", "acceptedWasteTypes", "ratePerGallonCents", "status", "updatedAt")
SELECT gen_random_uuid(), 'Liquid Environmental Solutions', '250 Gellhorn Dr', 'Houston', 'TX', '77013', '(866) 694-7327', ARRAY['Grease trap waste', 'Grit trap waste', 'Lint trap waste'], 18.5, 'ACTIVE', NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DisposalFacility" WHERE "name" ILIKE '%liquid environmental%');
UPDATE "DisposalFacility"
SET "ratesByWaste" = '{"Grease trap waste": "18.5", "Grit trap waste": "29", "Lint trap waste": "29"}'::jsonb,
    "acceptedWasteTypes" = ARRAY['Grease trap waste', 'Grit trap waste', 'Lint trap waste'],
    "ratePerGallonCents" = 18.5, "status" = 'ACTIVE', "updatedAt" = NOW()
WHERE "name" ILIKE '%liquid environmental%';

-- Southwaste on Hurst St: grease only, $0.17/gal.
INSERT INTO "DisposalFacility" ("id", "name", "addressLine1", "city", "state", "postalCode", "acceptedWasteTypes", "ratePerGallonCents", "status", "updatedAt")
SELECT gen_random_uuid(), 'Southwaste Disposal (Hurst St)', '6407 Hurst St', 'Houston', 'TX', '77008', ARRAY['Grease trap waste'], 17, 'ACTIVE', NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DisposalFacility" WHERE "name" ILIKE '%southwaste%' AND ("name" ILIKE '%hurst%' OR "addressLine1" ILIKE '%hurst%'))
  AND (SELECT COUNT(*) FROM "DisposalFacility" WHERE "name" ILIKE '%southwaste%') <> 1;
UPDATE "DisposalFacility"
SET "ratesByWaste" = '{"Grease trap waste": "17"}'::jsonb, "acceptedWasteTypes" = ARRAY['Grease trap waste'],
    "ratePerGallonCents" = 17, "status" = 'ACTIVE', "updatedAt" = NOW()
WHERE "name" ILIKE '%southwaste%'
  AND ("name" ILIKE '%hurst%' OR "addressLine1" ILIKE '%hurst%' OR (SELECT COUNT(*) FROM "DisposalFacility" WHERE "name" ILIKE '%southwaste%') = 1);

-- Downstream Environmental on Walnut Bend: grease only, $0.15/gal.
INSERT INTO "DisposalFacility" ("id", "name", "addressLine1", "city", "state", "postalCode", "acceptedWasteTypes", "ratePerGallonCents", "status", "updatedAt")
SELECT gen_random_uuid(), 'Downstream Environmental', '3737 Walnut Bend Ln', 'Houston', 'TX', '77042', ARRAY['Grease trap waste'], 15, 'ACTIVE', NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DisposalFacility" WHERE "name" ILIKE '%downstream%');
UPDATE "DisposalFacility"
SET "ratesByWaste" = '{"Grease trap waste": "15"}'::jsonb, "acceptedWasteTypes" = ARRAY['Grease trap waste'],
    "ratePerGallonCents" = 15, "status" = 'ACTIVE', "updatedAt" = NOW()
WHERE "name" ILIKE '%downstream%';
