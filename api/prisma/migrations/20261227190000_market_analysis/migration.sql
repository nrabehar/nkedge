CREATE TABLE "market"."analysis_settings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "values" JSONB NOT NULL DEFAULT '{}',
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "analysis_settings_pkey" PRIMARY KEY ("id")
);
