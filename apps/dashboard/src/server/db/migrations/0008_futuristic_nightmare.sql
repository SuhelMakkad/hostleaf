-- Labels become per-user (new NOT NULL `owner`). Existing rows have no owner to
-- backfill, so clear them (cascades to project_labels via FK) before adding the
-- column. Intentional clean slate — see the admin-dashboard scoping change.
DELETE FROM "labels";--> statement-breakpoint
DROP INDEX "labels_name_idx";--> statement-breakpoint
ALTER TABLE "labels" ADD COLUMN "owner" text NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "labels_owner_name_idx" ON "labels" USING btree ("owner","name");--> statement-breakpoint
CREATE INDEX "labels_owner_idx" ON "labels" USING btree ("owner");