ALTER TABLE "author_blocks" DROP CONSTRAINT "author_blocks_kind";--> statement-breakpoint
ALTER TABLE "author_block_items" ADD COLUMN "body" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "author_blocks" ADD CONSTRAINT "author_blocks_kind" CHECK ("author_blocks"."kind" in ('works', 'shows', 'records', 'video', 'books', 'text', 'cards', 'reviews'));