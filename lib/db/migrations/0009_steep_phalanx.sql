ALTER TABLE "plans" ALTER COLUMN "currency" SET DEFAULT 'inr';--> statement-breakpoint
ALTER TABLE "branding" ADD COLUMN "email" varchar(255);--> statement-breakpoint
ALTER TABLE "branding" ADD COLUMN "phone" varchar(50);--> statement-breakpoint
ALTER TABLE "branding" ADD COLUMN "address" text;