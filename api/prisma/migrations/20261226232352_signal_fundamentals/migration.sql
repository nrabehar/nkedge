ALTER TABLE "signals"."models" ADD COLUMN     "fundamentals" JSONB NOT NULL DEFAULT '{}';

ALTER TABLE "signals"."signals" ADD COLUMN     "fundamentals" JSONB;
