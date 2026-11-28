CREATE TABLE "order_downloads" (
	"id" serial PRIMARY KEY NOT NULL,
	"order_id" integer NOT NULL,
	"order_item_id" integer NOT NULL,
	"token_hash" text NOT NULL,
	"file_locale" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"downloads" integer DEFAULT 0 NOT NULL,
	"max_downloads" integer NOT NULL,
	"last_download_at" timestamp with time zone,
	"sent_to" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "order_downloads_token_hash_unique" UNIQUE("token_hash"),
	CONSTRAINT "order_downloads_locale" CHECK ("order_downloads"."file_locale" in ('et', 'en', 'ru')),
	CONSTRAINT "order_downloads_count" CHECK ("order_downloads"."downloads" >= 0 and "order_downloads"."downloads" <= "order_downloads"."max_downloads")
);
--> statement-breakpoint
ALTER TABLE "order_history" DROP CONSTRAINT "order_history_kind";--> statement-breakpoint
ALTER TABLE "order_downloads" ADD CONSTRAINT "order_downloads_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_downloads" ADD CONSTRAINT "order_downloads_order_item_id_order_items_id_fk" FOREIGN KEY ("order_item_id") REFERENCES "public"."order_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "order_downloads_order" ON "order_downloads" USING btree ("order_id");--> statement-breakpoint
ALTER TABLE "order_history" ADD CONSTRAINT "order_history_kind" CHECK ("order_history"."kind" in ('created', 'status', 'notified', 'download'));