CREATE SCHEMA IF NOT EXISTS "signals";

CREATE TABLE "signals"."models" (
    "id" UUID NOT NULL,
    "entry_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "params" JSONB NOT NULL DEFAULT '{}',
    "resolutions" TEXT[],
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "models_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "signals"."tracks" (
    "id" UUID NOT NULL,
    "model_id" UUID NOT NULL,
    "instrument_id" UUID NOT NULL,
    "resolution" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "reason" TEXT,
    "fingerprint" TEXT NOT NULL,
    "cost_percent" DECIMAL(12,8),
    "mintick" DECIMAL(24,10),
    "anchor_at" TIMESTAMPTZ(3),
    "trusted_from" TIMESTAMPTZ(3),
    "evaluated_to" TIMESTAMPTZ(3),
    "publish_from" TIMESTAMPTZ(3),
    "qualification" JSONB,
    "qualified_at" TIMESTAMPTZ(3),
    "checked_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "tracks_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "signals"."signals" (
    "id" UUID NOT NULL,
    "track_id" UUID NOT NULL,
    "side" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "published" BOOLEAN NOT NULL,
    "late" BOOLEAN NOT NULL DEFAULT false,
    "signaled_at" TIMESTAMPTZ(3) NOT NULL,
    "order_price" DECIMAL(24,10),
    "entry_at" TIMESTAMPTZ(3),
    "entry_price" DECIMAL(24,10),
    "stop" DECIMAL(24,10),
    "target" DECIMAL(24,10),
    "exit_at" TIMESTAMPTZ(3),
    "exit_price" DECIMAL(24,10),
    "exit_reason" TEXT,
    "result_percent" DECIMAL(14,8),
    "revised_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "signals_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "signals"."settings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "values" JSONB NOT NULL DEFAULT '{}',
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "settings_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "models_name_key" ON "signals"."models"("name");

CREATE INDEX "models_entry_id_idx" ON "signals"."models"("entry_id");

CREATE INDEX "tracks_status_idx" ON "signals"."tracks"("status");

CREATE UNIQUE INDEX "tracks_model_id_instrument_id_resolution_key" ON "signals"."tracks"("model_id", "instrument_id", "resolution");

CREATE INDEX "signals_track_id_state_idx" ON "signals"."signals"("track_id", "state");

CREATE INDEX "signals_published_signaled_at_idx" ON "signals"."signals"("published", "signaled_at");

CREATE UNIQUE INDEX "signals_track_id_side_label_signaled_at_key" ON "signals"."signals"("track_id", "side", "label", "signaled_at");

ALTER TABLE "signals"."models" ADD CONSTRAINT "models_entry_id_fkey" FOREIGN KEY ("entry_id") REFERENCES "library"."entries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "signals"."tracks" ADD CONSTRAINT "tracks_model_id_fkey" FOREIGN KEY ("model_id") REFERENCES "signals"."models"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "signals"."tracks" ADD CONSTRAINT "tracks_instrument_id_fkey" FOREIGN KEY ("instrument_id") REFERENCES "market"."instruments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "signals"."signals" ADD CONSTRAINT "signals_track_id_fkey" FOREIGN KEY ("track_id") REFERENCES "signals"."tracks"("id") ON DELETE CASCADE ON UPDATE CASCADE;
