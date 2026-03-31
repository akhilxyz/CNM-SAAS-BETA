DROP TABLE "token_packages" CASCADE;--> statement-breakpoint
DROP TABLE "token_payment_records" CASCADE;--> statement-breakpoint
DROP TABLE "token_transactions" CASCADE;--> statement-breakpoint
DROP TABLE "token_wallets" CASCADE;--> statement-breakpoint
ALTER TABLE "plans" ADD COLUMN "max_token" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "teams" ADD COLUMN "total_tokens" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "teams" ADD COLUMN "token_used" numeric(10, 2) DEFAULT '0' NOT NULL;