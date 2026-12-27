CREATE TABLE "market"."edge_searches" (
    "instrument_id" UUID NOT NULL,
    "computed_at" TIMESTAMPTZ(3) NOT NULL,
    "settings_key" TEXT NOT NULL,
    "result" JSONB NOT NULL,

    CONSTRAINT "edge_searches_pkey" PRIMARY KEY ("instrument_id")
);

ALTER TABLE "market"."edge_searches" ADD CONSTRAINT "edge_searches_instrument_id_fkey" FOREIGN KEY ("instrument_id") REFERENCES "market"."instruments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
