ALTER TABLE "leads" ADD COLUMN "new_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "leads_new" ON "leads" USING btree ("new_at") WHERE "leads"."new_at" is not null;