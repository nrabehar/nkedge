CREATE SCHEMA IF NOT EXISTS "ai";

ALTER TABLE "macro"."documents" ADD COLUMN     "body" TEXT,
ADD COLUMN     "body_at" TIMESTAMPTZ(3),
ADD COLUMN     "body_error" TEXT;

CREATE TABLE "ai"."providers" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "base_url" TEXT,
    "model" TEXT NOT NULL,
    "api_key" TEXT NOT NULL,
    "account" TEXT NOT NULL,
    "priority" INTEGER NOT NULL DEFAULT 100,
    "limits" JSONB NOT NULL DEFAULT '{}',
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "cooldown_until" TIMESTAMPTZ(3),
    "last_error" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "providers_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ai"."calls" (
    "id" UUID NOT NULL,
    "provider_id" UUID NOT NULL,
    "purpose" TEXT NOT NULL,
    "prompt_hash" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "input_tokens" INTEGER NOT NULL DEFAULT 0,
    "output_tokens" INTEGER NOT NULL DEFAULT 0,
    "latency_ms" INTEGER NOT NULL,
    "error" TEXT,
    "at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "calls_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "macro"."document_tones" (
    "document_id" UUID NOT NULL,
    "method" TEXT NOT NULL,
    "score" DOUBLE PRECISION NOT NULL,
    "confidence" DOUBLE PRECISION NOT NULL,
    "detail" JSONB NOT NULL DEFAULT '{}',
    "provider_id" UUID,
    "model" TEXT,
    "prompt_hash" TEXT,
    "computed_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "document_tones_pkey" PRIMARY KEY ("document_id","method")
);

CREATE UNIQUE INDEX "providers_name_key" ON "ai"."providers"("name");

CREATE INDEX "calls_provider_id_at_idx" ON "ai"."calls"("provider_id", "at");

CREATE INDEX "calls_at_idx" ON "ai"."calls"("at");

ALTER TABLE "ai"."calls" ADD CONSTRAINT "calls_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "ai"."providers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "macro"."document_tones" ADD CONSTRAINT "document_tones_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "macro"."documents"("id") ON DELETE CASCADE ON UPDATE CASCADE;
