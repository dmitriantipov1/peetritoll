-- Откуда пришёл гость (8.10, 01.12.2026): метки UTM, домен, с которого пришли, и страница входа —
-- у заявок и заказов с сайта. У старых записей и внесённых в админке — пусто
ALTER TABLE "requests" ADD COLUMN "attribution" jsonb;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "attribution" jsonb;