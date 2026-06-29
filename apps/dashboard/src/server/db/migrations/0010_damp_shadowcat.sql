CREATE TABLE "subscriptions" (
	"email" text PRIMARY KEY NOT NULL,
	"workos_user_id" text,
	"stripe_customer_id" text,
	"plan_slug" text DEFAULT 'free' NOT NULL,
	"subscription_status" text,
	"stripe_subscription_id" text,
	"stripe_price_id" text,
	"current_period_end" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "subscriptions_stripe_customer_id_unique" UNIQUE("stripe_customer_id"),
	CONSTRAINT "subscriptions_stripe_subscription_id_unique" UNIQUE("stripe_subscription_id")
);
