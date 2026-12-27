CREATE TABLE "ai"."settings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "values" JSONB NOT NULL DEFAULT '{}',
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "settings_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "macro"."sources" ADD COLUMN "poll_seconds" INTEGER;
