-- Имя гида — на каждом языке программы (22.12.2026). Прежнее общее имя переносим во все языки,
-- переводы правят в админке.
ALTER TABLE "tour_translations" ADD COLUMN "guide" text;--> statement-breakpoint
UPDATE "tour_translations" AS tt SET "guide" = t."guide" FROM "tours" AS t WHERE t."id" = tt."tour_id" AND t."guide" <> '';--> statement-breakpoint
ALTER TABLE "tours" DROP COLUMN "guide";
