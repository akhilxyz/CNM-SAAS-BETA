ALTER TABLE "plans" ADD COLUMN "razorpay_product_id" text;--> statement-breakpoint
ALTER TABLE "plans" ADD COLUMN "razorpay_price_id" text;--> statement-breakpoint
ALTER TABLE "teams" ADD COLUMN "razorpay_customer_id" text;--> statement-breakpoint
ALTER TABLE "teams" ADD COLUMN "razorpay_subscription_id" text;--> statement-breakpoint
ALTER TABLE "teams" ADD COLUMN "razorpay_product_id" text;--> statement-breakpoint
ALTER TABLE "teams" ADD CONSTRAINT "teams_razorpay_customer_id_unique" UNIQUE("razorpay_customer_id");--> statement-breakpoint
ALTER TABLE "teams" ADD CONSTRAINT "teams_razorpay_subscription_id_unique" UNIQUE("razorpay_subscription_id");