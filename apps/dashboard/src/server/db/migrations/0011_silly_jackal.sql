CREATE TABLE "feedbacks" (
	"id" text PRIMARY KEY NOT NULL,
	"owner" text NOT NULL,
	"type" text NOT NULL,
	"message" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolved_at" timestamp with time zone,
	CONSTRAINT "feedbacks_message_length" CHECK (char_length("feedbacks"."message") BETWEEN 1 AND 4000)
);
--> statement-breakpoint
CREATE INDEX "feedbacks_owner_idx" ON "feedbacks" USING btree ("owner");--> statement-breakpoint
CREATE INDEX "feedbacks_created_at_idx" ON "feedbacks" USING btree ("created_at");