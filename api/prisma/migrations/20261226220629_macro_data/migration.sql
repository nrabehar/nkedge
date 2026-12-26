CREATE SCHEMA IF NOT EXISTS "macro";

CREATE TABLE "macro"."sources" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "connector" TEXT NOT NULL,
    "config" JSONB NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "sources_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "macro"."source_states" (
    "source_id" UUID NOT NULL,
    "last_attempt_at" TIMESTAMPTZ(3),
    "last_success_at" TIMESTAMPTZ(3),
    "failures" INTEGER NOT NULL DEFAULT 0,
    "last_error" TEXT,
    "next_run_at" TIMESTAMPTZ(3),
    "backfilled_from" TIMESTAMPTZ(3),

    CONSTRAINT "source_states_pkey" PRIMARY KEY ("source_id")
);

CREATE TABLE "macro"."series" (
    "id" UUID NOT NULL,
    "source_id" UUID NOT NULL,
    "ref" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "unit" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "series_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "macro"."observations" (
    "series_id" UUID NOT NULL,
    "period" TIMESTAMPTZ(3) NOT NULL,
    "value" DOUBLE PRECISION NOT NULL,
    "first_value" DOUBLE PRECISION NOT NULL,
    "available_at" TIMESTAMPTZ(3) NOT NULL,
    "revised_at" TIMESTAMPTZ(3),

    CONSTRAINT "observations_pkey" PRIMARY KEY ("series_id","period")
);

CREATE TABLE "macro"."events" (
    "id" UUID NOT NULL,
    "source_id" UUID NOT NULL,
    "external_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "importance" INTEGER NOT NULL,
    "scheduled_at" TIMESTAMPTZ(3) NOT NULL,
    "period" TEXT,
    "unit" TEXT,
    "actual" DOUBLE PRECISION,
    "forecast" DOUBLE PRECISION,
    "previous" DOUBLE PRECISION,
    "first_actual" DOUBLE PRECISION,
    "actual_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "events_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "macro"."documents" (
    "id" UUID NOT NULL,
    "source_id" UUID NOT NULL,
    "external_id" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "published_at" TIMESTAMPTZ(3) NOT NULL,
    "summary" TEXT,
    "seen_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "documents_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "macro"."settings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "values" JSONB NOT NULL DEFAULT '{}',
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "settings_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "sources_name_key" ON "macro"."sources"("name");

CREATE INDEX "series_subject_kind_idx" ON "macro"."series"("subject", "kind");

CREATE UNIQUE INDEX "series_source_id_ref_key" ON "macro"."series"("source_id", "ref");

CREATE INDEX "observations_series_id_available_at_idx" ON "macro"."observations"("series_id", "available_at");

CREATE INDEX "events_subject_scheduled_at_idx" ON "macro"."events"("subject", "scheduled_at");

CREATE INDEX "events_scheduled_at_idx" ON "macro"."events"("scheduled_at");

CREATE UNIQUE INDEX "events_source_id_external_id_key" ON "macro"."events"("source_id", "external_id");

CREATE INDEX "documents_subject_published_at_idx" ON "macro"."documents"("subject", "published_at");

CREATE UNIQUE INDEX "documents_source_id_external_id_key" ON "macro"."documents"("source_id", "external_id");

ALTER TABLE "macro"."source_states" ADD CONSTRAINT "source_states_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "macro"."sources"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "macro"."series" ADD CONSTRAINT "series_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "macro"."sources"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "macro"."observations" ADD CONSTRAINT "observations_series_id_fkey" FOREIGN KEY ("series_id") REFERENCES "macro"."series"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "macro"."events" ADD CONSTRAINT "events_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "macro"."sources"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "macro"."documents" ADD CONSTRAINT "documents_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "macro"."sources"("id") ON DELETE CASCADE ON UPDATE CASCADE;
