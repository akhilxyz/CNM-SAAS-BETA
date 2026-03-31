CREATE TABLE "drip_campaign_audiences" (
	"id" serial PRIMARY KEY NOT NULL,
	"drip_campaign_id" integer NOT NULL,
	"type" varchar(50) NOT NULL,
	"value" jsonb
);
--> statement-breakpoint
CREATE TABLE "drip_campaign_sequences" (
	"id" serial PRIMARY KEY NOT NULL,
	"drip_campaign_id" integer NOT NULL,
	"template_id" integer NOT NULL,
	"order" integer NOT NULL,
	"timing_type" varchar(50) NOT NULL,
	"timing_config" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "drip_campaign_subscribers" (
	"id" serial PRIMARY KEY NOT NULL,
	"drip_campaign_id" integer NOT NULL,
	"contact_id" integer NOT NULL,
	"status" varchar(50) DEFAULT 'running' NOT NULL,
	"started_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "drip_campaign_triggers" (
	"id" serial PRIMARY KEY NOT NULL,
	"drip_campaign_id" integer NOT NULL,
	"type" varchar(50) NOT NULL,
	"event" varchar(100) NOT NULL,
	"config" jsonb
);
--> statement-breakpoint
CREATE TABLE "drip_campaigns" (
	"id" serial PRIMARY KEY NOT NULL,
	"team_id" integer NOT NULL,
	"instance_id" integer NOT NULL,
	"name" varchar(255) NOT NULL,
	"status" varchar(50) DEFAULT 'active' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "drip_scheduled_messages" (
	"id" serial PRIMARY KEY NOT NULL,
	"subscriber_id" integer NOT NULL,
	"sequence_id" integer NOT NULL,
	"scheduled_at" timestamp NOT NULL,
	"status" varchar(50) DEFAULT 'pending' NOT NULL,
	"error" text
);
--> statement-breakpoint
CREATE TABLE "woocommerce_automations" (
	"id" serial PRIMARY KEY NOT NULL,
	"team_id" integer NOT NULL,
	"event_type" varchar(50) NOT NULL,
	"template_id" integer NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "team_event_type_idx" UNIQUE("team_id","event_type")
);
--> statement-breakpoint
CREATE TABLE "woocommerce_logs" (
	"id" serial PRIMARY KEY NOT NULL,
	"team_id" integer NOT NULL,
	"event_type" varchar(50) NOT NULL,
	"order_id" varchar(100),
	"customer_phone" varchar(50),
	"template_id" integer,
	"status" varchar(20) DEFAULT 'success' NOT NULL,
	"error" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "woocommerce_settings" (
	"id" serial PRIMARY KEY NOT NULL,
	"team_id" integer NOT NULL,
	"instance_id" integer,
	"store_url" varchar(255) NOT NULL,
	"consumer_key" varchar(255) NOT NULL,
	"consumer_secret" varchar(255) NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "woocommerce_settings_team_id_unique" UNIQUE("team_id")
);
--> statement-breakpoint
ALTER TABLE "plans" ADD COLUMN "is_drip_campaigns_enabled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "drip_campaign_audiences" ADD CONSTRAINT "drip_campaign_audiences_drip_campaign_id_drip_campaigns_id_fk" FOREIGN KEY ("drip_campaign_id") REFERENCES "public"."drip_campaigns"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "drip_campaign_sequences" ADD CONSTRAINT "drip_campaign_sequences_drip_campaign_id_drip_campaigns_id_fk" FOREIGN KEY ("drip_campaign_id") REFERENCES "public"."drip_campaigns"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "drip_campaign_sequences" ADD CONSTRAINT "drip_campaign_sequences_template_id_waba_templates_id_fk" FOREIGN KEY ("template_id") REFERENCES "public"."waba_templates"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "drip_campaign_subscribers" ADD CONSTRAINT "drip_campaign_subscribers_drip_campaign_id_drip_campaigns_id_fk" FOREIGN KEY ("drip_campaign_id") REFERENCES "public"."drip_campaigns"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "drip_campaign_subscribers" ADD CONSTRAINT "drip_campaign_subscribers_contact_id_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contacts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "drip_campaign_triggers" ADD CONSTRAINT "drip_campaign_triggers_drip_campaign_id_drip_campaigns_id_fk" FOREIGN KEY ("drip_campaign_id") REFERENCES "public"."drip_campaigns"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "drip_campaigns" ADD CONSTRAINT "drip_campaigns_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "drip_campaigns" ADD CONSTRAINT "drip_campaigns_instance_id_evolution_instances_id_fk" FOREIGN KEY ("instance_id") REFERENCES "public"."evolution_instances"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "drip_scheduled_messages" ADD CONSTRAINT "drip_scheduled_messages_subscriber_id_drip_campaign_subscribers_id_fk" FOREIGN KEY ("subscriber_id") REFERENCES "public"."drip_campaign_subscribers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "drip_scheduled_messages" ADD CONSTRAINT "drip_scheduled_messages_sequence_id_drip_campaign_sequences_id_fk" FOREIGN KEY ("sequence_id") REFERENCES "public"."drip_campaign_sequences"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "woocommerce_automations" ADD CONSTRAINT "woocommerce_automations_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "woocommerce_automations" ADD CONSTRAINT "woocommerce_automations_template_id_waba_templates_id_fk" FOREIGN KEY ("template_id") REFERENCES "public"."waba_templates"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "woocommerce_logs" ADD CONSTRAINT "woocommerce_logs_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "woocommerce_logs" ADD CONSTRAINT "woocommerce_logs_template_id_waba_templates_id_fk" FOREIGN KEY ("template_id") REFERENCES "public"."waba_templates"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "woocommerce_settings" ADD CONSTRAINT "woocommerce_settings_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "woocommerce_settings" ADD CONSTRAINT "woocommerce_settings_instance_id_evolution_instances_id_fk" FOREIGN KEY ("instance_id") REFERENCES "public"."evolution_instances"("id") ON DELETE set null ON UPDATE no action;