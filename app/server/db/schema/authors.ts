// Авторы «Музея» (7.2, решение 04.12.2026): ведутся в админке, страница автора собирается из блоков.
// Автор — карточка в «Музее» и страница /authors/<slug>; языки показа — как у товаров (8.5).
// Блоки — разделы страницы по порядку: работы, выставки, записи, видео, книги, свободный текст,
// карточки и отзывы (14.12.2026, страница Кириллова).
// У блока — элементы (картина, афиша, запись YouTube, книга из магазина, карточка, отзыв). Типы — shared/authors.ts.
import {
  check,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core'
import { relations, sql } from 'drizzle-orm'
import type { ContentLocale } from '../../../shared/locales'
import type { Localized } from '../../../shared/menu'
import type { AuthorBlockKind, AuthorBlockTexts, AuthorFact } from '../../../shared/authors'
import { users } from './users'
import { media } from './media'
import { products } from './shop'

export const authors = pgTable(
  'authors',
  {
    id: serial('id').primaryKey(),
    // Адрес страницы /authors/<slug> — один на все языки (имя латиницей)
    slug: text('slug').notNull().unique(),
    // Порядок карточек в «Музее»
    sort: integer('sort').notNull().default(0),
    // На каких языках автор есть на сайте (8.5): выключен — нет ни карточки, ни страницы
    locales: text('locales').array().$type<ContentLocale[]>().notNull(),
    photoId: uuid('photo_id').references(() => media.id, { onDelete: 'set null' }),
    // Портрет из public/images — у авторов, перенесённых из кода до загрузки фото
    legacyPhoto: text('legacy_photo'),
    updatedBy: integer('updated_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    index('authors_sort').on(t.sort),
    check('authors_slug', sql`${t.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`),
    check('authors_locales', sql`${t.locales} <@ array['et', 'en', 'ru']::text[]`),
  ],
)

// «Об авторе» на каждом языке: карточка в «Музее», баннер и первый раздел страницы
export const authorTranslations = pgTable(
  'author_translations',
  {
    authorId: integer('author_id')
      .notNull()
      .references(() => authors.id, { onDelete: 'cascade' }),
    locale: text('locale').$type<ContentLocale>().notNull(),
    name: text('name').notNull(),
    // «Художник, график» — под именем в карточке и в баннере
    role: text('role').notNull().default(''),
    // Короткий текст — карточка в «Музее» и описание для поиска по умолчанию
    summary: text('summary').notNull().default(''),
    // Баннер: заголовок и строка под ним; пусто — имя и род занятий
    heroTitle: text('hero_title').notNull().default(''),
    heroLead: text('hero_lead').notNull().default(''),
    // Раздел «Об авторе»: надзаголовок, заголовок, рассказ (редактор), цитата под портретом
    aboutCrumb: text('about_crumb').notNull().default(''),
    aboutLead: text('about_lead').notNull().default(''),
    about: text('about').notNull().default(''),
    quote: text('quote').notNull().default(''),
    // Факты строками «подпись — значение»: «Кто — Художник, график»
    facts: jsonb('facts').$type<AuthorFact[]>().notNull().default([]),
    seoTitle: text('seo_title'),
    seoDescription: text('seo_description'),
  },
  (t) => [
    primaryKey({ columns: [t.authorId, t.locale] }),
    check('author_translations_locale', sql`${t.locale} in ('et', 'en', 'ru')`),
  ],
)

// Разделы страницы после «Об авторе», по порядку
export const authorBlocks = pgTable(
  'author_blocks',
  {
    id: serial('id').primaryKey(),
    authorId: integer('author_id')
      .notNull()
      .references(() => authors.id, { onDelete: 'cascade' }),
    sort: integer('sort').notNull().default(0),
    kind: text('kind').$type<AuthorBlockKind>().notNull(),
    // Надзаголовок, заголовок, вводный заголовок и текст раздела на каждом языке
    texts: jsonb('texts').$type<Localized<AuthorBlockTexts>>().notNull().default({}),
    // Записи: обложка над списком (аудиокнига) и подпись к ней на каждом языке
    coverId: uuid('cover_id').references(() => media.id, { onDelete: 'set null' }),
    legacyCover: text('legacy_cover'),
    coverCaption: jsonb('cover_caption').$type<Localized<string>>().notNull().default({}),
    // Видео: id ролика YouTube
    youtube: text('youtube'),
  },
  (t) => [
    index('author_blocks_author').on(t.authorId, t.sort),
    check(
      'author_blocks_kind',
      sql`${t.kind} in ('works', 'shows', 'records', 'video', 'books', 'text', 'cards', 'reviews')`,
    ),
  ],
)

// Элементы блока: картина или афиша (фото), запись (YouTube), книга (товар магазина),
// карточка (фото, заголовок, текст), отзыв (текст и подпись)
export const authorBlockItems = pgTable(
  'author_block_items',
  {
    id: serial('id').primaryKey(),
    blockId: integer('block_id')
      .notNull()
      .references(() => authorBlocks.id, { onDelete: 'cascade' }),
    sort: integer('sort').notNull().default(0),
    mediaId: uuid('media_id').references(() => media.id, { onDelete: 'set null' }),
    legacyImage: text('legacy_image'),
    // Запись: id ролика; пусто — «запись скоро»
    youtube: text('youtube'),
    productId: integer('product_id').references(() => products.id, { onDelete: 'cascade' }),
    // Подпись картины, афиши или название записи на каждом языке; у карточки — заголовок,
    // у отзыва — кто написал
    caption: jsonb('caption').$type<Localized<string>>().notNull().default({}),
    // Текст карточки или отзыва; у картины — описание для окна с фото (14.12.2026)
    body: jsonb('body').$type<Localized<string>>().notNull().default({}),
  },
  (t) => [index('author_block_items_block').on(t.blockId, t.sort)],
)

export const authorsRelations = relations(authors, ({ many, one }) => ({
  translations: many(authorTranslations),
  blocks: many(authorBlocks),
  photo: one(media, { fields: [authors.photoId], references: [media.id] }),
}))

export const authorTranslationsRelations = relations(authorTranslations, ({ one }) => ({
  author: one(authors, { fields: [authorTranslations.authorId], references: [authors.id] }),
}))

export const authorBlocksRelations = relations(authorBlocks, ({ many, one }) => ({
  author: one(authors, { fields: [authorBlocks.authorId], references: [authors.id] }),
  items: many(authorBlockItems),
  cover: one(media, { fields: [authorBlocks.coverId], references: [media.id] }),
}))

export const authorBlockItemsRelations = relations(authorBlockItems, ({ one }) => ({
  block: one(authorBlocks, { fields: [authorBlockItems.blockId], references: [authorBlocks.id] }),
  media: one(media, { fields: [authorBlockItems.mediaId], references: [media.id] }),
  product: one(products, { fields: [authorBlockItems.productId], references: [products.id] }),
}))

export type AuthorRow = typeof authors.$inferSelect
