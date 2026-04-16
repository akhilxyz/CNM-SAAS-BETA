CREATE TABLE IF NOT EXISTS "platform_infrastructure_billing" (
	"id" serial PRIMARY KEY NOT NULL,
	"service_name" varchar(50) NOT NULL,
	"billing_month" varchar(20) NOT NULL,
	"cost" numeric(10, 2) DEFAULT '0' NOT NULL,
	"is_paid" boolean DEFAULT false NOT NULL,
	"metadata" jsonb DEFAULT '{}',
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "teams" ADD COLUMN IF NOT EXISTS "google_sheets" jsonb DEFAULT '[]'::jsonb;