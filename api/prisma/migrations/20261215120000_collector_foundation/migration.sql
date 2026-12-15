-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "collection";

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "market";

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "sources";

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "vault";

-- CreateTable
CREATE TABLE "collection"."targets" (
    "id" UUID NOT NULL,
    "instrument_id" UUID NOT NULL,
    "resolution" TEXT NOT NULL,
    "since" TIMESTAMPTZ(3) NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "targets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "collection"."coverage" (
    "id" UUID NOT NULL,
    "instrument_id" UUID NOT NULL,
    "resolution" TEXT NOT NULL,
    "from_at" TIMESTAMPTZ(3) NOT NULL,
    "to_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "coverage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "market"."instruments" (
    "id" UUID NOT NULL,
    "source_id" UUID NOT NULL,
    "symbol" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "tradeable" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "instruments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "market"."candles" (
    "instrument_id" UUID NOT NULL,
    "resolution" TEXT NOT NULL,
    "time" TIMESTAMPTZ(3) NOT NULL,
    "bid_open" DECIMAL(24,10) NOT NULL,
    "bid_high" DECIMAL(24,10) NOT NULL,
    "bid_low" DECIMAL(24,10) NOT NULL,
    "bid_close" DECIMAL(24,10) NOT NULL,
    "ask_open" DECIMAL(24,10) NOT NULL,
    "ask_high" DECIMAL(24,10) NOT NULL,
    "ask_low" DECIMAL(24,10) NOT NULL,
    "ask_close" DECIMAL(24,10) NOT NULL,
    "volume" INTEGER NOT NULL,

    CONSTRAINT "candles_pkey" PRIMARY KEY ("instrument_id","resolution","time")
);

-- CreateTable
CREATE TABLE "sources"."data_sources" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "environment" TEXT NOT NULL,
    "config" JSONB NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "data_sources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vault"."secrets" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "key_version" TEXT NOT NULL,
    "wrapped_key" BYTEA NOT NULL,
    "payload" BYTEA NOT NULL,
    "hint" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "secrets_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "targets_instrument_id_resolution_key" ON "collection"."targets"("instrument_id", "resolution");

-- CreateIndex
CREATE INDEX "coverage_instrument_id_resolution_from_at_idx" ON "collection"."coverage"("instrument_id", "resolution", "from_at");

-- CreateIndex
CREATE UNIQUE INDEX "instruments_source_id_symbol_key" ON "market"."instruments"("source_id", "symbol");

-- CreateIndex
CREATE UNIQUE INDEX "data_sources_name_key" ON "sources"."data_sources"("name");

-- CreateIndex
CREATE UNIQUE INDEX "secrets_name_key" ON "vault"."secrets"("name");

-- AddForeignKey
ALTER TABLE "collection"."targets" ADD CONSTRAINT "targets_instrument_id_fkey" FOREIGN KEY ("instrument_id") REFERENCES "market"."instruments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collection"."coverage" ADD CONSTRAINT "coverage_instrument_id_fkey" FOREIGN KEY ("instrument_id") REFERENCES "market"."instruments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "market"."instruments" ADD CONSTRAINT "instruments_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "sources"."data_sources"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "market"."candles" ADD CONSTRAINT "candles_instrument_id_fkey" FOREIGN KEY ("instrument_id") REFERENCES "market"."instruments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- AddCheckConstraint
ALTER TABLE "collection"."coverage" ADD CONSTRAINT "coverage_range_check" CHECK ("to_at" > "from_at");
