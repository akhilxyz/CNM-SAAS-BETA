CREATE TABLE "whatsapp_embedded_instances" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"team_id" integer NOT NULL,
	"user_id" integer NOT NULL,
	"business_manager_id" text,
	"waba_id" text,
	"phone_number_id" text NOT NULL,
	"phone_number" text,
	"display_phone_number" text,
	"access_token_encrypted" text NOT NULL,
	"connection_type" varchar(20) DEFAULT 'embedded' NOT NULL,
	"coexistence_status" varchar(20) DEFAULT 'unknown',
	"instance_status" varchar(20) DEFAULT 'active' NOT NULL,
	"webhook_verify_token" text NOT NULL,
	"business_name" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "whatsapp_token_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"team_id" integer NOT NULL,
	"instance_id" uuid,
	"to_number" text,
	"message_type" varchar(50) DEFAULT 'text',
	"tokens_used" integer DEFAULT 1 NOT NULL,
	"admin_note" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "whatsapp_tokens" (
	"team_id" integer PRIMARY KEY NOT NULL,
	"balance" integer DEFAULT 0 NOT NULL,
	"total_allocated" integer DEFAULT 0 NOT NULL,
	"total_sent" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "branding" ADD COLUMN "login_logo_url" text;--> statement-breakpoint
ALTER TABLE "branding" ADD COLUMN "primary_color" varchar(20) DEFAULT '#6366f1';--> statement-breakpoint
ALTER TABLE "whatsapp_embedded_instances" ADD CONSTRAINT "whatsapp_embedded_instances_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "whatsapp_embedded_instances" ADD CONSTRAINT "whatsapp_embedded_instances_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "whatsapp_token_logs" ADD CONSTRAINT "whatsapp_token_logs_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "whatsapp_token_logs" ADD CONSTRAINT "whatsapp_token_logs_instance_id_whatsapp_embedded_instances_id_fk" FOREIGN KEY ("instance_id") REFERENCES "public"."whatsapp_embedded_instances"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "whatsapp_tokens" ADD CONSTRAINT "whatsapp_tokens_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE cascade ON UPDATE no action;