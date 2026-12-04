-- Авторы «Музея» в админке (7.2, решение 04.12.2026): автор с языками показа, «Об авторе» на каждом
-- языке, блоки страницы по порядку и их элементы (картины, афиши, записи YouTube, книги из магазина)
CREATE TABLE "author_block_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"block_id" integer NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"media_id" uuid,
	"legacy_image" text,
	"youtube" text,
	"product_id" integer,
	"caption" jsonb DEFAULT '{}'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "author_blocks" (
	"id" serial PRIMARY KEY NOT NULL,
	"author_id" integer NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"kind" text NOT NULL,
	"texts" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"cover_id" uuid,
	"legacy_cover" text,
	"cover_caption" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"youtube" text,
	CONSTRAINT "author_blocks_kind" CHECK ("author_blocks"."kind" in ('works', 'shows', 'records', 'video', 'books', 'text'))
);
--> statement-breakpoint
CREATE TABLE "author_translations" (
	"author_id" integer NOT NULL,
	"locale" text NOT NULL,
	"name" text NOT NULL,
	"role" text DEFAULT '' NOT NULL,
	"summary" text DEFAULT '' NOT NULL,
	"hero_title" text DEFAULT '' NOT NULL,
	"hero_lead" text DEFAULT '' NOT NULL,
	"about_crumb" text DEFAULT '' NOT NULL,
	"about_lead" text DEFAULT '' NOT NULL,
	"about" text DEFAULT '' NOT NULL,
	"quote" text DEFAULT '' NOT NULL,
	"facts" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"seo_title" text,
	"seo_description" text,
	CONSTRAINT "author_translations_author_id_locale_pk" PRIMARY KEY("author_id","locale"),
	CONSTRAINT "author_translations_locale" CHECK ("author_translations"."locale" in ('et', 'en', 'ru'))
);
--> statement-breakpoint
CREATE TABLE "authors" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"locales" text[] NOT NULL,
	"photo_id" uuid,
	"legacy_photo" text,
	"updated_by" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "authors_slug_unique" UNIQUE("slug"),
	CONSTRAINT "authors_slug" CHECK ("authors"."slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
	CONSTRAINT "authors_locales" CHECK ("authors"."locales" <@ array['et', 'en', 'ru']::text[])
);
--> statement-breakpoint
ALTER TABLE "author_block_items" ADD CONSTRAINT "author_block_items_block_id_author_blocks_id_fk" FOREIGN KEY ("block_id") REFERENCES "public"."author_blocks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "author_block_items" ADD CONSTRAINT "author_block_items_media_id_media_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "author_block_items" ADD CONSTRAINT "author_block_items_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "author_blocks" ADD CONSTRAINT "author_blocks_author_id_authors_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."authors"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "author_blocks" ADD CONSTRAINT "author_blocks_cover_id_media_id_fk" FOREIGN KEY ("cover_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "author_translations" ADD CONSTRAINT "author_translations_author_id_authors_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."authors"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "authors" ADD CONSTRAINT "authors_photo_id_media_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "authors" ADD CONSTRAINT "authors_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "author_block_items_block" ON "author_block_items" USING btree ("block_id","sort");--> statement-breakpoint
CREATE INDEX "author_blocks_author" ON "author_blocks" USING btree ("author_id","sort");--> statement-breakpoint
CREATE INDEX "authors_sort" ON "authors" USING btree ("sort");