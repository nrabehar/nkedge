ALTER TABLE "macro"."events" ADD COLUMN     "consensus" DOUBLE PRECISION,
ADD COLUMN     "consensus_at" TIMESTAMPTZ(3);

CREATE TABLE "macro"."bias_settings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "values" JSONB NOT NULL DEFAULT '{}',
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "bias_settings_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "macro"."bias_snapshots" (
    "id" UUID NOT NULL,
    "computed_at" TIMESTAMPTZ(3) NOT NULL,
    "subject" TEXT NOT NULL,
    "score" DOUBLE PRECISION NOT NULL,
    "factors" JSONB NOT NULL,
    "drivers" JSONB NOT NULL,

    CONSTRAINT "bias_snapshots_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "macro"."bias_validations" (
    "factor" TEXT NOT NULL,
    "horizon_minutes" INTEGER NOT NULL,
    "computed_at" TIMESTAMPTZ(3) NOT NULL,
    "samples" INTEGER NOT NULL,
    "ic" DOUBLE PRECISION NOT NULL,
    "t_stat" DOUBLE PRECISION NOT NULL,
    "hit_rate" DOUBLE PRECISION NOT NULL,
    "folds" JSONB NOT NULL,
    "passed" BOOLEAN NOT NULL,

    CONSTRAINT "bias_validations_pkey" PRIMARY KEY ("factor","horizon_minutes")
);

CREATE INDEX "bias_snapshots_subject_computed_at_idx" ON "macro"."bias_snapshots"("subject", "computed_at");

CREATE INDEX "bias_snapshots_computed_at_idx" ON "macro"."bias_snapshots"("computed_at");

UPDATE "macro"."events" SET "consensus" = "forecast", "consensus_at" = "created_at" WHERE "actual" IS NULL OR ("actual_at" IS NOT NULL AND "created_at" < "actual_at");

UPDATE "macro"."events" SET "consensus" = "forecast" WHERE "consensus" IS NULL AND "actual" IS NOT NULL;
