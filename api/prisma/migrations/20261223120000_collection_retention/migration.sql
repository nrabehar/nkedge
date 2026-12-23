ALTER TABLE "collection"."targets"
    ADD COLUMN "max_bars" INTEGER,
    ADD COLUMN "retained_from" TIMESTAMPTZ(3),
    ADD COLUMN "stored_bars" INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN "stored_from" TIMESTAMPTZ(3),
    ADD COLUMN "stored_to" TIMESTAMPTZ(3),
    ADD COLUMN "measured_at" TIMESTAMPTZ(3);
