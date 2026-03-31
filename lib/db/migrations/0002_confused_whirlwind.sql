ALTER TABLE "waba_templates" DROP CONSTRAINT "waba_templates_meta_id_unique";--> statement-breakpoint

ALTER TABLE "waba_templates" ADD CONSTRAINT "waba_template_instance_meta_id_idx" UNIQUE("instance_id","meta_id");