CREATE SCHEMA IF NOT EXISTS "operations";

CREATE TABLE "operations"."services" (
    "name" TEXT NOT NULL,
    "started_at" TIMESTAMPTZ(3) NOT NULL,
    "seen_at" TIMESTAMPTZ(3) NOT NULL,
    "memory_bytes" BIGINT,

    CONSTRAINT "services_pkey" PRIMARY KEY ("name")
);

CREATE TABLE "operations"."backups" (
    "id" SERIAL NOT NULL,
    "state" TEXT NOT NULL DEFAULT 'requested',
    "origin" TEXT NOT NULL DEFAULT 'schedule',
    "file" TEXT,
    "bytes" BIGINT,
    "with_market_history" BOOLEAN NOT NULL DEFAULT true,
    "problem" TEXT,
    "requested_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "started_at" TIMESTAMPTZ(3),
    "finished_at" TIMESTAMPTZ(3),

    CONSTRAINT "backups_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "operations"."settings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "values" JSONB NOT NULL DEFAULT '{}',
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "settings_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "backups_state_requested_at_idx" ON "operations"."backups"("state", "requested_at");
