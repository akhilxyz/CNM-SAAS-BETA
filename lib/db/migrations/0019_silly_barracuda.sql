
/* 
    Unfortunately in current drizzle-kit version we can't automatically get name for primary key.
    We are working on making it available!

    Meanwhile you can:
        1. Check pk name in your database, by running
            SELECT constraint_name FROM information_schema.table_constraints
            WHERE table_schema = 'public'
                AND table_name = 'messages'
                AND constraint_type = 'PRIMARY KEY';
        2. Uncomment code below and paste pk name manually
        
    Hope to release this update as soon as possible
*/

ALTER TABLE "messages" DROP CONSTRAINT "messages_pkey";--> statement-breakpoint
ALTER TABLE "whatsapp_token_logs" ALTER COLUMN "instance_id" SET DATA TYPE integer;--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_id_chat_id_pk" PRIMARY KEY("id","chat_id");--> statement-breakpoint