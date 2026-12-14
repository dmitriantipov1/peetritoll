// Рассылка подписчикам (8.2, этап 5): письма из админки (слой 3) и журнал отправки (слой 4).
// Тексты по языкам — одним jsonb: письмо целиком на языке, переводы отдельно не ищут.
import {
  check,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  unique,
} from 'drizzle-orm/pg-core'
import { sql } from 'drizzle-orm'
import type { Localized } from '../../../shared/menu'
import type { ContentLocale } from '../../../shared/locales'
import type {
  NewsletterContent,
  NewsletterSendStatus,
  NewsletterStatus,
} from '../../../shared/newsletters'
import { users } from './users'
import { leads } from './leads'

export const newsletters = pgTable(
  'newsletters',
  {
    id: serial('id').primaryKey(),
    // draft — правится; sending и sent — только смотреть (слой 4)
    status: text('status').$type<NewsletterStatus>().notNull().default('draft'),
    content: jsonb('content').$type<Localized<NewsletterContent>>().notNull().default({}),
    createdBy: integer('created_by').references(() => users.id, { onDelete: 'set null' }),
    updatedBy: integer('updated_by').references(() => users.id, { onDelete: 'set null' }),
    sentAt: timestamp('sent_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [check('newsletters_status', sql`${t.status} in ('draft', 'sending', 'sent')`)],
)

export type NewsletterRow = typeof newsletters.$inferSelect

// Журнал отправки (слой 4): строка на получателя. Список фиксируется при нажатии «Отправить»,
// дальше очередь (server/tasks/newsletters/send.ts) шлёт queued порциями.
// e-mail и язык — снимком: лид могут поправить или удалить, а журнал должен остаться как было.
export const newsletterSends = pgTable(
  'newsletter_sends',
  {
    id: serial('id').primaryKey(),
    newsletterId: integer('newsletter_id')
      .notNull()
      .references(() => newsletters.id, { onDelete: 'cascade' }),
    leadId: integer('lead_id').references(() => leads.id, { onDelete: 'set null' }),
    email: text('email').notNull(),
    locale: text('locale').$type<ContentLocale>().notNull(),
    // queued — ждёт, sent — ушло, failed — почта не приняла, skipped — не слали (причина в error)
    status: text('status').$type<NewsletterSendStatus>().notNull().default('queued'),
    error: text('error'),
    sentAt: timestamp('sent_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique('newsletter_sends_lead').on(t.newsletterId, t.leadId),
    index('newsletter_sends_queue').on(t.status, t.id),
    check('newsletter_sends_status', sql`${t.status} in ('queued', 'sent', 'failed', 'skipped')`),
  ],
)

export type NewsletterSendRow = typeof newsletterSends.$inferSelect
