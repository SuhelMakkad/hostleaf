-- Decouple the user-facing subdomain from the immutable project id.
-- Add the column nullable, backfill existing rows to their id (the previous
-- subdomain == id behavior), then enforce NOT NULL and uniqueness.
ALTER TABLE "projects" ADD COLUMN "subdomain" text;--> statement-breakpoint
UPDATE "projects" SET "subdomain" = "id" WHERE "subdomain" IS NULL;--> statement-breakpoint
ALTER TABLE "projects" ALTER COLUMN "subdomain" SET NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "projects_subdomain_idx" ON "projects" USING btree ("subdomain");
