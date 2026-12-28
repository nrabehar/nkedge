CREATE TABLE "market"."scanner_settings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "values" JSONB NOT NULL DEFAULT '{}',
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "scanner_settings_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "market"."snapshots" (
    "instrument_id" UUID NOT NULL,
    "computed_at" TIMESTAMPTZ(3) NOT NULL,
    "values" JSONB NOT NULL,

    CONSTRAINT "snapshots_pkey" PRIMARY KEY ("instrument_id")
);

CREATE TABLE "market"."profiles" (
    "instrument_id" UUID NOT NULL,
    "computed_at" TIMESTAMPTZ(3) NOT NULL,
    "values" JSONB NOT NULL,

    CONSTRAINT "profiles_pkey" PRIMARY KEY ("instrument_id")
);

CREATE TABLE "market"."release_reactions" (
    "instrument_id" UUID NOT NULL,
    "computed_at" TIMESTAMPTZ(3) NOT NULL,
    "values" JSONB NOT NULL,

    CONSTRAINT "release_reactions_pkey" PRIMARY KEY ("instrument_id")
);

CREATE TABLE "market"."links" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "computed_at" TIMESTAMPTZ(3) NOT NULL,
    "values" JSONB NOT NULL,

    CONSTRAINT "links_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "market"."views" (
    "id" UUID NOT NULL,
    "owner" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "query" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "views_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "views_owner_name_key" ON "market"."views"("owner", "name");

ALTER TABLE "market"."snapshots" ADD CONSTRAINT "snapshots_instrument_id_fkey" FOREIGN KEY ("instrument_id") REFERENCES "market"."instruments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "market"."profiles" ADD CONSTRAINT "profiles_instrument_id_fkey" FOREIGN KEY ("instrument_id") REFERENCES "market"."instruments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "market"."release_reactions" ADD CONSTRAINT "release_reactions_instrument_id_fkey" FOREIGN KEY ("instrument_id") REFERENCES "market"."instruments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
