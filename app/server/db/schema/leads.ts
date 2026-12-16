// Лиды (8.2): один человек — один контакт, его заявки (а позже заказы и подписка) — события.
// Склейка: по почте, без почты — по телефону. Автотеги ставит сайт по источнику, свои — персонал.
// Согласие на рассылку — отдельно от согласия на обработку: рассылку шлём только с ним.
import {
  boolean,
  check,
  index,
  integer,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core'
import { relations, sql } from 'drizzle-orm'
import type { ContentLocale } from '../../../shared/locales'
import type { LeadMarketing } from '../../../shared/leads'

export const leads = pgTable(
  'leads',
  {
    id: serial('id').primaryKey(),
    name: text('name').notNull(),
    // Ключ склейки. В нижнем регистре
    email: text('email').unique(),
    // Телефон как его ввели — для показа и звонка
    phone: text('phone'),
    // Только цифры — запасной ключ склейки и поиск возможных дублей
    phoneKey: text('phone_key'),
    // Язык писем: язык версии сайта, с которой пришло последнее обращение
    locale: text('locale').$type<ContentLocale>().notNull(),
    // no — не давал, pending — ждём подтверждения по письму (подписка), yes — согласен
    marketing: text('marketing').$type<LeadMarketing>().notNull().default('no'),
    // Когда и где дал согласие на рассылку или отписался — доказательство (8.2)
    marketingAt: timestamp('marketing_at', { withTimezone: true }),
    marketingSource: text('marketing_source'),
    // Ключ ссылки «Отписаться» в письмах рассылки (этап 5, 14.12.2026). Постоянный: ссылка из старого
    // письма тоже должна работать. Даёт только отписку, поэтому хранится как есть
    unsubscribeKey: uuid('unsubscribe_key').notNull().defaultRandom().unique(),
    // С какого момента контакт ждёт внимания (8.2, 16.12.2026): новый с сайта или снова написал через
    // «Написать нам». null — просмотрен. Считает счётчик в меню админки
    newAt: timestamp('new_at', { withTimezone: true }),
    lastEventAt: timestamp('last_event_at', { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    index('leads_phone_key').on(t.phoneKey),
    index('leads_last_event').on(t.lastEventAt),
    index('leads_new')
      .on(t.newAt)
      .where(sql`${t.newAt} is not null`),
    check('leads_locale', sql`${t.locale} in ('et', 'en', 'ru')`),
    check('leads_marketing', sql`${t.marketing} in ('no', 'pending', 'yes')`),
    check('leads_contact', sql`${t.email} is not null or ${t.phoneKey} is not null`),
  ],
)

// Теги лида. auto — поставил сайт по источнику («бронь стола», «мероприятие: Ночь музеев»),
// их не убрать: они показывают, откуда пришёл человек. Свои — персонал.
export const leadTags = pgTable(
  'lead_tags',
  {
    leadId: integer('lead_id')
      .notNull()
      .references(() => leads.id, { onDelete: 'cascade' }),
    tag: text('tag').notNull(),
    auto: boolean('auto').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.leadId, t.tag] }), index('lead_tags_tag').on(t.tag)],
)

export const leadsRelations = relations(leads, ({ many }) => ({
  tags: many(leadTags),
}))

export const leadTagsRelations = relations(leadTags, ({ one }) => ({
  lead: one(leads, { fields: [leadTags.leadId], references: [leads.id] }),
}))

export type LeadRow = typeof leads.$inferSelect
