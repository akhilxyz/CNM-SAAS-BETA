CREATE TABLE "drip_execution_queue" (
	"id" serial PRIMARY KEY NOT NULL,
	"subscriber_id" integer NOT NULL,
	"node_id" varchar(100) NOT NULL,
	"scheduled_at" timestamp NOT NULL,
	"status" varchar(50) DEFAULT 'pending' NOT NULL,
	"error" text
);
--> statement-breakpoint
CREATE TABLE "drip_message_logs" (
	"id" serial PRIMARY KEY NOT NULL,
	"subscriber_id" integer NOT NULL,
	"node_id" varchar(100) NOT NULL,
	"idempotency_key" varchar(200) NOT NULL,
	"status" varchar(50) DEFAULT 'sent' NOT NULL,
	"message_id" varchar(200),
	"failed_reason" text,
	"sent_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "drip_message_logs_idempotency_key_unique" UNIQUE("idempotency_key")
);
--> statement-breakpoint
CREATE TABLE "drip_webhook_endpoints" (
	"id" serial PRIMARY KEY NOT NULL,
	"campaign_id" integer NOT NULL,
	"token" varchar(100) NOT NULL,
	"secret" varchar(200),
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "drip_webhook_endpoints_token_unique" UNIQUE("token")
);
--> statement-breakpoint
ALTER TABLE "drip_campaign_audiences" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "drip_campaign_sequences" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "drip_campaign_triggers" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "drip_scheduled_messages" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP TABLE "drip_campaign_audiences" CASCADE;--> statement-breakpoint
DROP TABLE "drip_campaign_sequences" CASCADE;--> statement-breakpoint
DROP TABLE "drip_campaign_triggers" CASCADE;--> statement-breakpoint
DROP TABLE "drip_scheduled_messages" CASCADE;--> statement-breakpoint
ALTER TABLE "drip_campaigns" ALTER COLUMN "status" SET DEFAULT 'draft';--> statement-breakpoint
ALTER TABLE "branding" ADD COLUMN "secondary_color" varchar(20) DEFAULT '#EC4899';--> statement-breakpoint
ALTER TABLE "drip_campaign_subscribers" ADD COLUMN "current_node_id" varchar(100);--> statement-breakpoint
ALTER TABLE "drip_campaign_subscribers" ADD COLUMN "next_execute_at" timestamp;--> statement-breakpoint
ALTER TABLE "drip_campaign_subscribers" ADD COLUMN "last_sent_at" timestamp;--> statement-breakpoint
ALTER TABLE "drip_campaign_subscribers" ADD COLUMN "goal_achieved_at" timestamp;--> statement-breakpoint
ALTER TABLE "drip_campaign_subscribers" ADD COLUMN "conversion_source" varchar(100);--> statement-breakpoint
ALTER TABLE "drip_campaign_subscribers" ADD COLUMN "re_entry_count" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "drip_campaign_subscribers" ADD COLUMN "state" jsonb;--> statement-breakpoint
ALTER TABLE "drip_campaign_subscribers" ADD COLUMN "updated_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "drip_campaigns" ADD COLUMN "type" varchar(50) DEFAULT 'event' NOT NULL;--> statement-breakpoint
ALTER TABLE "drip_campaigns" ADD COLUMN "trigger_config" jsonb;--> statement-breakpoint
ALTER TABLE "drip_campaigns" ADD COLUMN "audience_config" jsonb;--> statement-breakpoint
ALTER TABLE "drip_campaigns" ADD COLUMN "goal_config" jsonb;--> statement-breakpoint
ALTER TABLE "drip_campaigns" ADD COLUMN "flow_data" jsonb;--> statement-breakpoint
ALTER TABLE "drip_campaigns" ADD COLUMN "timezone" varchar(100) DEFAULT 'UTC' NOT NULL;--> statement-breakpoint
ALTER TABLE "drip_campaigns" ADD COLUMN "rate_limit_per_min" integer DEFAULT 20 NOT NULL;--> statement-breakpoint
ALTER TABLE "drip_campaigns" ADD COLUMN "time_window_start" varchar(5);--> statement-breakpoint
ALTER TABLE "drip_campaigns" ADD COLUMN "time_window_end" varchar(5);--> statement-breakpoint
ALTER TABLE "drip_campaigns" ADD COLUMN "re_entry_days" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "drip_execution_queue" ADD CONSTRAINT "drip_execution_queue_subscriber_id_drip_campaign_subscribers_id_fk" FOREIGN KEY ("subscriber_id") REFERENCES "public"."drip_campaign_subscribers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "drip_message_logs" ADD CONSTRAINT "drip_message_logs_subscriber_id_drip_campaign_subscribers_id_fk" FOREIGN KEY ("subscriber_id") REFERENCES "public"."drip_campaign_subscribers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "drip_webhook_endpoints" ADD CONSTRAINT "drip_webhook_endpoints_campaign_id_drip_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."drip_campaigns"("id") ON DELETE cascade ON UPDATE no action;