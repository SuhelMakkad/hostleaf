CREATE TABLE "project_traffic" (
	"project_id" text NOT NULL,
	"day" date NOT NULL,
	"requests" bigint DEFAULT 0 NOT NULL,
	"bytes" bigint DEFAULT 0 NOT NULL,
	CONSTRAINT "project_traffic_project_id_day_pk" PRIMARY KEY("project_id","day")
);
--> statement-breakpoint
CREATE INDEX "project_traffic_day_idx" ON "project_traffic" USING btree ("day");