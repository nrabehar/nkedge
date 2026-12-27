CREATE SCHEMA IF NOT EXISTS "workspace";

CREATE TABLE "workspace"."documents" (
    "id" UUID NOT NULL,
    "owner" TEXT NOT NULL,
    "user_id" UUID,
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "bytes" INTEGER NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "device" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "documents_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "workspace"."versions" (
    "document_id" UUID NOT NULL,
    "revision" INTEGER NOT NULL,
    "value" JSONB NOT NULL,
    "bytes" INTEGER NOT NULL,
    "device" TEXT,
    "saved_at" TIMESTAMPTZ(3) NOT NULL,
    "kept_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "versions_pkey" PRIMARY KEY ("document_id", "revision")
);

CREATE TABLE "workspace"."settings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "values" JSONB NOT NULL DEFAULT '{}',
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "settings_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "documents_owner_key_key" ON "workspace"."documents"("owner", "key");

CREATE INDEX "documents_user_id_idx" ON "workspace"."documents"("user_id");

ALTER TABLE "workspace"."documents" ADD CONSTRAINT "documents_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "workspace"."versions" ADD CONSTRAINT "versions_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "workspace"."documents"("id") ON DELETE CASCADE ON UPDATE CASCADE;
