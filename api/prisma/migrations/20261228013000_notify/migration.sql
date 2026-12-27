CREATE SCHEMA IF NOT EXISTS "notify";

CREATE TABLE "notify"."alerts" (
    "id" UUID NOT NULL,
    "owner" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "instrument_id" UUID,
    "resolution" TEXT,
    "condition" JSONB NOT NULL,
    "trigger" TEXT NOT NULL,
    "message" TEXT NOT NULL DEFAULT '',
    "urgent" BOOLEAN NOT NULL DEFAULT false,
    "cooldown_seconds" INTEGER NOT NULL DEFAULT 0,
    "expires_at" TIMESTAMPTZ(3),
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "stop_reason" TEXT,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "state" JSONB NOT NULL DEFAULT '{}',
    "fired_count" INTEGER NOT NULL DEFAULT 0,
    "last_fired_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "alerts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "notify"."notifications" (
    "id" UUID NOT NULL,
    "owner" TEXT NOT NULL,
    "alert_id" UUID,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "link" TEXT,
    "urgent" BOOLEAN NOT NULL DEFAULT false,
    "dedupe_key" TEXT NOT NULL,
    "read_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "notify"."profiles" (
    "owner" TEXT NOT NULL,
    "values" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "profiles_pkey" PRIMARY KEY ("owner")
);

CREATE TABLE "notify"."channels" (
    "id" UUID NOT NULL,
    "owner" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "config" JSONB NOT NULL DEFAULT '{}',
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "failures" INTEGER NOT NULL DEFAULT 0,
    "last_error" TEXT,
    "last_ok_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "channels_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "notify"."deliveries" (
    "id" UUID NOT NULL,
    "notification_id" UUID NOT NULL,
    "channel_id" UUID NOT NULL,
    "status" TEXT NOT NULL,
    "held" BOOLEAN NOT NULL DEFAULT false,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "next_at" TIMESTAMPTZ(3) NOT NULL,
    "reason" TEXT,
    "sent_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "deliveries_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "notify"."senders" (
    "kind" TEXT NOT NULL,
    "config" JSONB NOT NULL DEFAULT '{}',
    "tested_at" TIMESTAMPTZ(3) NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "senders_pkey" PRIMARY KEY ("kind")
);

CREATE TABLE "notify"."watch_cursors" (
    "name" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "watch_cursors_pkey" PRIMARY KEY ("name")
);

CREATE TABLE "notify"."settings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "values" JSONB NOT NULL DEFAULT '{}',
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "settings_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "alerts_owner_created_at_idx" ON "notify"."alerts"("owner", "created_at");

CREATE INDEX "alerts_enabled_kind_idx" ON "notify"."alerts"("enabled", "kind");

CREATE INDEX "alerts_instrument_id_idx" ON "notify"."alerts"("instrument_id");

CREATE INDEX "notifications_owner_created_at_idx" ON "notify"."notifications"("owner", "created_at" DESC);

CREATE INDEX "notifications_created_at_idx" ON "notify"."notifications"("created_at");

CREATE INDEX "notifications_alert_id_idx" ON "notify"."notifications"("alert_id");

CREATE UNIQUE INDEX "notifications_owner_dedupe_key_key" ON "notify"."notifications"("owner", "dedupe_key");

CREATE INDEX "channels_owner_idx" ON "notify"."channels"("owner");

CREATE INDEX "deliveries_status_next_at_idx" ON "notify"."deliveries"("status", "next_at");

CREATE INDEX "deliveries_channel_id_created_at_idx" ON "notify"."deliveries"("channel_id", "created_at");

CREATE UNIQUE INDEX "deliveries_notification_id_channel_id_key" ON "notify"."deliveries"("notification_id", "channel_id");

ALTER TABLE "notify"."alerts" ADD CONSTRAINT "alerts_instrument_id_fkey" FOREIGN KEY ("instrument_id") REFERENCES "market"."instruments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "notify"."notifications" ADD CONSTRAINT "notifications_alert_id_fkey" FOREIGN KEY ("alert_id") REFERENCES "notify"."alerts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "notify"."deliveries" ADD CONSTRAINT "deliveries_notification_id_fkey" FOREIGN KEY ("notification_id") REFERENCES "notify"."notifications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "notify"."deliveries" ADD CONSTRAINT "deliveries_channel_id_fkey" FOREIGN KEY ("channel_id") REFERENCES "notify"."channels"("id") ON DELETE CASCADE ON UPDATE CASCADE;
