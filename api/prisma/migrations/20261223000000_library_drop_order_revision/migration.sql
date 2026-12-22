DROP INDEX "library"."entries_category_id_sort_order_idx";

CREATE INDEX "entries_category_id_idx" ON "library"."entries"("category_id");

ALTER TABLE "library"."families" DROP COLUMN "sort_order";

ALTER TABLE "library"."categories" DROP COLUMN "sort_order";

ALTER TABLE "library"."entries" DROP COLUMN "sort_order", DROP COLUMN "revision";
