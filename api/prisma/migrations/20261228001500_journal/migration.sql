CREATE SCHEMA IF NOT EXISTS "journal";

CREATE TABLE "journal"."accounts" (
    "id" UUID NOT NULL,
    "owner" TEXT NOT NULL,
    "user_id" UUID,
    "name" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "currency" TEXT NOT NULL,
    "starting_balance" DECIMAL(24,8) NOT NULL,
    "origin" TEXT NOT NULL DEFAULT 'manual',
    "archived" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "accounts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "journal"."trades" (
    "id" UUID NOT NULL,
    "account_id" UUID NOT NULL,
    "instrument_id" UUID,
    "signal_id" UUID,
    "symbol" TEXT NOT NULL,
    "side" TEXT NOT NULL,
    "size" DECIMAL(24,10) NOT NULL,
    "contract_size" DECIMAL(24,10) NOT NULL DEFAULT 1,
    "quote_currency" TEXT NOT NULL,
    "fixed_rate" DECIMAL(24,12),
    "entry_at" TIMESTAMPTZ(3) NOT NULL,
    "entry_price" DECIMAL(24,10) NOT NULL,
    "initial_stop" DECIMAL(24,10),
    "stop" DECIMAL(24,10),
    "target" DECIMAL(24,10),
    "levels_at" TIMESTAMPTZ(3) NOT NULL,
    "checked_to" TIMESTAMPTZ(3),
    "follow" BOOLEAN NOT NULL DEFAULT true,
    "touched" JSONB,
    "fees" DECIMAL(24,8) NOT NULL DEFAULT 0,
    "risk_money" DECIMAL(24,8),
    "status" TEXT NOT NULL DEFAULT 'open',
    "exit_at" TIMESTAMPTZ(3),
    "exit_price" DECIMAL(24,10),
    "exit_reason" TEXT,
    "result" DECIMAL(24,8),
    "estimated" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT NOT NULL DEFAULT '',
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "source" TEXT NOT NULL DEFAULT 'manual',
    "external_id" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "trades_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "journal"."exits" (
    "id" UUID NOT NULL,
    "trade_id" UUID NOT NULL,
    "at" TIMESTAMPTZ(3) NOT NULL,
    "size" DECIMAL(24,10) NOT NULL,
    "price" DECIMAL(24,10) NOT NULL,
    "reason" TEXT NOT NULL,
    "estimated" BOOLEAN NOT NULL DEFAULT false,
    "rate" DECIMAL(24,12),
    "result" DECIMAL(24,8),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exits_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "journal"."settings" (
    "owner" TEXT NOT NULL,
    "user_id" UUID,
    "values" JSONB NOT NULL DEFAULT '{}',
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "settings_pkey" PRIMARY KEY ("owner")
);

CREATE UNIQUE INDEX "accounts_owner_name_key" ON "journal"."accounts"("owner", "name");

CREATE INDEX "trades_account_id_status_exit_at_idx" ON "journal"."trades"("account_id", "status", "exit_at");

CREATE INDEX "trades_status_follow_idx" ON "journal"."trades"("status", "follow");

CREATE INDEX "trades_signal_id_idx" ON "journal"."trades"("signal_id");

CREATE UNIQUE INDEX "trades_account_id_external_id_key" ON "journal"."trades"("account_id", "external_id");

CREATE INDEX "exits_trade_id_at_idx" ON "journal"."exits"("trade_id", "at");

ALTER TABLE "journal"."accounts" ADD CONSTRAINT "accounts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "journal"."trades" ADD CONSTRAINT "trades_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "journal"."accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "journal"."trades" ADD CONSTRAINT "trades_instrument_id_fkey" FOREIGN KEY ("instrument_id") REFERENCES "market"."instruments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "journal"."trades" ADD CONSTRAINT "trades_signal_id_fkey" FOREIGN KEY ("signal_id") REFERENCES "signals"."signals"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "journal"."exits" ADD CONSTRAINT "exits_trade_id_fkey" FOREIGN KEY ("trade_id") REFERENCES "journal"."trades"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "journal"."settings" ADD CONSTRAINT "settings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
