-- CreateTable
CREATE TABLE "library"."families" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "script_kind" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "labels" JSONB NOT NULL DEFAULT '{}',
    "icon" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "families_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "library"."categories" (
    "id" UUID NOT NULL,
    "family_id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "labels" JSONB NOT NULL DEFAULT '{}',
    "icon" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "families_slug_key" ON "library"."families"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "categories_family_id_slug_key" ON "library"."categories"("family_id", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "categories_id_family_id_key" ON "library"."categories"("id", "family_id");

-- AddForeignKey
ALTER TABLE "library"."categories" ADD CONSTRAINT "categories_family_id_fkey" FOREIGN KEY ("family_id") REFERENCES "library"."families"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Seed the families
INSERT INTO "library"."families" ("id", "slug", "script_kind", "name", "labels", "sort_order", "updated_at") VALUES
    (gen_random_uuid(), 'tool', 'tool', 'Drawing tools', '{"en":"Drawing tools","fr":"Outils de dessin"}', 0, CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'indicator', 'indicator', 'Indicators', '{"en":"Indicators","fr":"Indicateurs"}', 1, CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'strategy', 'strategy', 'Strategies', '{"en":"Strategies","fr":"Stratégies"}', 2, CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'library', 'library', 'Libraries', '{"en":"Libraries","fr":"Bibliothèques"}', 3, CURRENT_TIMESTAMP);

-- Seed the categories the web app already knew
INSERT INTO "library"."categories" ("id", "family_id", "slug", "name", "labels", "sort_order", "updated_at")
SELECT gen_random_uuid(), f."id", c."slug", c."name", jsonb_build_object('en', c."name", 'fr', c."fr"), c."sort_order", CURRENT_TIMESTAMP
FROM (VALUES
    ('tool', 'lines', 'Lines', 'Lignes', 0),
    ('tool', 'channels', 'Channels', 'Canaux', 1),
    ('tool', 'pitchforks', 'Pitchforks', 'Fourches', 2),
    ('tool', 'fib', 'Fibonacci', 'Fibonacci', 3),
    ('tool', 'gann', 'Gann', 'Gann', 4),
    ('tool', 'patterns', 'Chart patterns', 'Figures chartistes', 5),
    ('tool', 'waves', 'Elliott waves', 'Vagues d’Elliott', 6),
    ('tool', 'cycles', 'Cycles', 'Cycles', 7),
    ('tool', 'shapes', 'Shapes', 'Formes', 8),
    ('tool', 'positions', 'Positions', 'Positions', 9),
    ('tool', 'measures', 'Measurement', 'Mesure', 10),
    ('tool', 'notes', 'Text and measures', 'Texte et mesures', 11),
    ('indicator', 'trend', 'Trend', 'Tendance', 0),
    ('indicator', 'momentum', 'Momentum', 'Momentum', 1),
    ('indicator', 'volatility', 'Volatility', 'Volatilité', 2),
    ('indicator', 'volume', 'Volume', 'Volume', 3),
    ('indicator', 'levels', 'Support and resistance', 'Support et résistance', 4),
    ('indicator', 'statistics', 'Statistics', 'Statistiques', 5),
    ('indicator', 'structure', 'Market structure', 'Structure de marché', 6),
    ('indicator', 'cycles', 'Cycles', 'Cycles', 7),
    ('indicator', 'sessions', 'Sessions', 'Sessions', 8),
    ('indicator', 'timeframe', 'Multi-timeframe', 'Multi-timeframe', 9),
    ('strategy', 'strategy', 'Strategies', 'Stratégies', 0)
) AS c("family", "slug", "name", "fr", "sort_order")
JOIN "library"."families" f ON f."slug" = c."family";

-- Keep any category already used by an entry but unknown above
INSERT INTO "library"."categories" ("id", "family_id", "slug", "name", "labels", "sort_order", "updated_at")
SELECT gen_random_uuid(), f."id", used."category", initcap(replace(used."category", '-', ' ')), '{}', 100, CURRENT_TIMESTAMP
FROM (SELECT DISTINCT "kind", "category" FROM "library"."entries") used
JOIN "library"."families" f ON f."slug" = used."kind"
WHERE NOT EXISTS (
    SELECT 1 FROM "library"."categories" c WHERE c."family_id" = f."id" AND c."slug" = used."category"
);

-- Link the entries
ALTER TABLE "library"."entries" ADD COLUMN "family_id" UUID, ADD COLUMN "category_id" UUID;

UPDATE "library"."entries" e
SET "family_id" = f."id", "category_id" = c."id"
FROM "library"."families" f
JOIN "library"."categories" c ON c."family_id" = f."id"
WHERE f."slug" = e."kind" AND c."slug" = e."category";

ALTER TABLE "library"."entries" ALTER COLUMN "family_id" SET NOT NULL, ALTER COLUMN "category_id" SET NOT NULL;

DROP INDEX "library"."entries_kind_category_sort_order_idx";
DROP INDEX "library"."entries_kind_slug_key";
ALTER TABLE "library"."entries" DROP COLUMN "kind", DROP COLUMN "category";

-- CreateIndex
CREATE UNIQUE INDEX "entries_family_id_slug_key" ON "library"."entries"("family_id", "slug");

-- CreateIndex
CREATE INDEX "entries_category_id_sort_order_idx" ON "library"."entries"("category_id", "sort_order");

-- AddForeignKey
ALTER TABLE "library"."entries" ADD CONSTRAINT "entries_family_id_fkey" FOREIGN KEY ("family_id") REFERENCES "library"."families"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "library"."entries" ADD CONSTRAINT "entries_category_id_family_id_fkey" FOREIGN KEY ("category_id", "family_id") REFERENCES "library"."categories"("id", "family_id") ON DELETE RESTRICT ON UPDATE CASCADE;
