// Рассылка подписчикам (8.2, этап 5, слой 3 — 14.12.2026): письмо в админке на трёх языках.
// Общий файл: схема формы и сервера, типы экрана.
// Подписчик получает письмо на своём языке; нет текста на его языке — эстонский (бизнес в Эстонии),
// нет и эстонского — письма ему нет (решение 14.12.2026, newsletterLocaleFor).
import { z } from 'zod'
import { contentLocales, type ContentLocale } from './locales'
import type { Localized } from './menu'

export const newsletterStatuses = ['draft', 'sending', 'sent'] as const
export type NewsletterStatus = (typeof newsletterStatuses)[number]
export const newsletterStatusNames: Record<NewsletterStatus, string> = {
  draft: 'Черновик',
  sending: 'Отправляется',
  sent: 'Отправлено',
}

export const newsletterSendStatuses = ['queued', 'sent', 'failed', 'skipped'] as const
export type NewsletterSendStatus = (typeof newsletterSendStatuses)[number]
export const newsletterSendStatusNames: Record<NewsletterSendStatus, string> = {
  queued: 'В очереди',
  sent: 'Ушло',
  failed: 'Не ушло',
  skipped: 'Пропущено',
}

/** Письмо на одном языке. Тема — она же заголовок в письме */
export interface NewsletterContent {
  subject: string
  /** Абзацы через пустую строку */
  body: string
  /** Кнопка по желанию: надпись и ссылка — обе или ни одной */
  buttonLabel: string
  buttonUrl: string
}

const contentSchema = z
  .object({
    subject: z.string().trim().max(150, 'Тема — до 150 знаков').default(''),
    body: z.string().trim().max(10000, 'Текст — до 10 000 знаков').default(''),
    buttonLabel: z.string().trim().max(40, 'Надпись кнопки — до 40 знаков').default(''),
    buttonUrl: z
      .string()
      .trim()
      .max(500)
      .default('')
      .refine((v) => !v || /^https?:\/\/\S+$/.test(v), 'Ссылка кнопки — адрес с https://'),
  })
  .refine((c) => !c.buttonLabel === !c.buttonUrl, {
    message: 'У кнопки нужны и надпись, и ссылка',
    path: ['buttonUrl'],
  })
  .refine((c) => !c.subject === !c.body, {
    message: 'Нужны и тема, и текст — или оставьте язык пустым',
    path: ['body'],
  })

export const newsletterInputSchema = z.object({
  content: z
    .partialRecord(z.enum(contentLocales), contentSchema)
    .refine(
      (c) => Object.values(c).some((v) => v?.subject),
      'Напишите письмо хотя бы на одном языке',
    ),
})
export type NewsletterInput = z.infer<typeof newsletterInputSchema>

export const newsletterTestSchema = z.object({ locale: z.enum(contentLocales) })

/** Языки, на которых письмо готово: есть тема и текст */
export function newsletterLocales(content: Localized<NewsletterContent>): ContentLocale[] {
  return contentLocales.filter((l) => content[l]?.subject && content[l]?.body)
}

/** Язык, на котором письмо уйдёт, если на языке подписчика текста нет */
export const NEWSLETTER_FALLBACK_LOCALE: ContentLocale = 'et'

/** На каком языке письмо получит подписчик: свой, иначе эстонский; null — не получит */
export function newsletterLocaleFor(
  content: Localized<NewsletterContent>,
  locale: ContentLocale,
): ContentLocale | null {
  const ready = newsletterLocales(content)
  if (ready.includes(locale)) return locale
  return ready.includes(NEWSLETTER_FALLBACK_LOCALE) ? NEWSLETTER_FALLBACK_LOCALE : null
}

/** Текст письма абзацами */
export function newsletterParagraphs(body: string): string[] {
  return body
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
}

/** Тема для списка: русская, иначе эстонская, иначе любая */
export function newsletterTitle(content: Localized<NewsletterContent>): string {
  return content.ru?.subject || content.et?.subject || content.en?.subject || 'Без темы'
}

export interface AdminNewsletter {
  id: number
  status: NewsletterStatus
  content: Localized<NewsletterContent>
  createdAt: string
  updatedAt: string
  sentAt: string | null
}

/** Строка журнала отправки */
export interface AdminNewsletterSend {
  id: number
  leadId: number | null
  email: string
  locale: ContentLocale
  status: NewsletterSendStatus
  error: string | null
  sentAt: string | null
}

export type NewsletterSendCounts = Record<NewsletterSendStatus, number>

/** Сколько подписчиков (рассылка «да» и есть e-mail) на каждом языке */
export type NewsletterAudience = Record<ContentLocale, number>
