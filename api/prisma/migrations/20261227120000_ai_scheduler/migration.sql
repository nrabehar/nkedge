ALTER TABLE "ai"."providers" DROP COLUMN "priority";

ALTER TABLE "ai"."calls" ADD COLUMN "role" TEXT NOT NULL DEFAULT 'first';
