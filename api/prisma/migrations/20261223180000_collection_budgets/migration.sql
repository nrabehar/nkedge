ALTER TABLE "collection"."targets" DROP COLUMN "max_bars";

CREATE TABLE "collection"."budgets" (
    "instrument_id" UUID NOT NULL,
    "max_bytes" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "budgets_pkey" PRIMARY KEY ("instrument_id")
);

ALTER TABLE "collection"."budgets" ADD CONSTRAINT "budgets_instrument_id_fkey" FOREIGN KEY ("instrument_id") REFERENCES "market"."instruments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
