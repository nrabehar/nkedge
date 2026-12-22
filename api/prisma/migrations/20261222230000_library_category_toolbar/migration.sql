ALTER TABLE "library"."categories" ADD COLUMN "toolbar" TEXT;

UPDATE "library"."categories" AS c
SET "toolbar" = layout."toolbar"
FROM "library"."families" AS f,
  (VALUES
    ('lines', 'trend-lines'), ('channels', 'trend-lines'), ('pitchforks', 'trend-lines'),
    ('fib', 'fibonacci'), ('gann', 'fibonacci'),
    ('patterns', 'patterns'), ('waves', 'patterns'), ('cycles', 'patterns'),
    ('positions', 'forecasting'), ('measures', 'forecasting'),
    ('shapes', 'shapes'),
    ('notes', 'annotations')
  ) AS layout("slug", "toolbar")
WHERE f."id" = c."family_id" AND f."script_kind" = 'tool' AND c."slug" = layout."slug";
