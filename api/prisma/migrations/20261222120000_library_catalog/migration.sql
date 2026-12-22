-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "library";

-- CreateTable
CREATE TABLE "library"."entries" (
    "id" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "icon" TEXT,
    "seed" JSONB,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "entries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "entries_kind_category_sort_order_idx" ON "library"."entries"("kind", "category", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "entries_kind_slug_key" ON "library"."entries"("kind", "slug");
