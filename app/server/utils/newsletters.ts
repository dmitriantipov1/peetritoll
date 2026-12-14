// Рассылка подписчикам (8.2, этап 5): черновики писем, просмотр, пробное письмо (слой 3);
// отправка очередью и журнал (слой 4). Доступно в серверном коде без импорта.
//
// Отправка: startNewsletter фиксирует получателей (newsletter_sends), дальше processNewsletterQueue
// шлёт порцию queued раз в минуту (задача newsletters:send) — темп NUXT_NEWSLETTER_PER_MINUTE.
// Перед каждым письмом — проверка, что человек не отписался. Очередь пуста — письмо «Отправлено».
import { and, asc, count, desc, eq, isNotNull } from 'drizzle-orm'
import { leads, newsletterSends, newsletters, type NewsletterRow } from '../db/schema'
import { contentLocales, type ContentLocale } from '#shared/locales'
import type { Localized } from '#shared/menu'
import {
  newsletterLocaleFor,
  newsletterParagraphs,
  newsletterSendStatuses,
  type AdminNewsletter,
  type AdminNewsletterSend,
  type NewsletterSendCounts,
  type NewsletterAudience,
  type NewsletterContent,
  type NewsletterInput,
} from '#shared/newsletters'
import type { Letter } from './mail-layout'

function toAdmin(row: NewsletterRow): AdminNewsletter {
  return {
    id: row.id,
    status: row.status,
    content: row.content,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    sentAt: row.sentAt?.toISOString() ?? null,
  }
}

export async function loadNewsletters(): Promise<AdminNewsletter[]> {
  const rows = await useDb().select().from(newsletters).orderBy(desc(newsletters.updatedAt))
  return rows.map(toAdmin)
}

export async function loadNewsletter(id: number): Promise<AdminNewsletter> {
  const [row] = await useDb().select().from(newsletters).where(eq(newsletters.id, id)).limit(1)
  if (!row) throw createError({ statusCode: 404, message: 'Письмо не найдено' })
  return toAdmin(row)
}

/** Пустые языки не храним */
function clean(content: NewsletterInput['content']): Localized<NewsletterContent> {
  return Object.fromEntries(
    contentLocales.filter((l) => content[l]?.subject).map((l) => [l, content[l]!]),
  ) as Localized<NewsletterContent>
}

export async function createNewsletter(input: NewsletterInput, userId: number): Promise<number> {
  const [row] = await useDb()
    .insert(newsletters)
    .values({ content: clean(input.content), createdBy: userId, updatedBy: userId })
    .returning({ id: newsletters.id })
  return row!.id
}

/** Править можно только черновик: отправленное письмо — уже история */
export async function updateNewsletter(id: number, input: NewsletterInput, userId: number) {
  const [row] = await useDb()
    .update(newsletters)
    .set({ content: clean(input.content), updatedBy: userId })
    .where(and(eq(newsletters.id, id), eq(newsletters.status, 'draft')))
    .returning({ id: newsletters.id })
  if (!row) await notDraft(id)
}

export async function deleteNewsletter(id: number) {
  const [row] = await useDb()
    .delete(newsletters)
    .where(and(eq(newsletters.id, id), eq(newsletters.status, 'draft')))
    .returning({ id: newsletters.id })
  if (!row) await notDraft(id)
}

async function notDraft(id: number): Promise<never> {
  await loadNewsletter(id) // нет письма — 404
  throw createError({
    statusCode: 409,
    message: 'Письмо уже отправлено — его можно только смотреть',
  })
}

/** Подписчики по языкам: рассылка «да» и есть e-mail */
export async function newsletterAudience(): Promise<NewsletterAudience> {
  const rows = await useDb()
    .select({ locale: leads.locale, n: count() })
    .from(leads)
    .where(and(eq(leads.marketing, 'yes'), isNotNull(leads.email)))
    .groupBy(leads.locale)
  const audience = { et: 0, en: 0, ru: 0 } as NewsletterAudience
  for (const r of rows) audience[r.locale] = r.n
  return audience
}

const words: Record<
  ContentLocale,
  { hello: string; why: string; unsubscribe: string; test: string }
> = {
  ru: {
    hello: 'Здравствуйте!',
    why: 'Вы получили это письмо, потому что согласились получать рассылку таверны-музея Peetri Toll.',
    unsubscribe: 'Отписаться',
    test: 'Пробное',
  },
  et: {
    hello: 'Tere!',
    why: 'Saite selle kirja, sest nõustusite saama kõrtsi-muuseumi Peetri Toll uudiskirja.',
    unsubscribe: 'Loobu uudiskirjast',
    test: 'Proov',
  },
  en: {
    hello: 'Hello!',
    why: 'You are receiving this email because you agreed to receive news from the Peetri Toll tavern and museum.',
    unsubscribe: 'Unsubscribe',
    test: 'Test',
  },
}

/** Письмо рассылки на одном языке. unsubscribeUrl — личная ссылка подписчика (слой 2) */
export function newsletterLetter(
  c: NewsletterContent,
  locale: ContentLocale,
  unsubscribeUrl: string,
  opts: { test?: boolean } = {},
): Letter {
  const w = words[locale]
  return {
    locale,
    subject: opts.test ? `[${w.test}] ${c.subject}` : c.subject,
    title: c.subject,
    greeting: w.hello,
    blocks: [
      ...newsletterParagraphs(c.body).map((text) => ({ kind: 'text' as const, text })),
      ...(c.buttonLabel && c.buttonUrl
        ? [{ kind: 'button' as const, label: c.buttonLabel, url: c.buttonUrl }]
        : []),
      { kind: 'unsubscribe', text: w.why, label: w.unsubscribe, url: unsubscribeUrl },
    ],
  }
}

/** Пример ссылки отписки для просмотра и пробного письма: страница скажет, что ссылка не работает */
const sampleUnsubscribe = (locale: ContentLocale) => `${siteUrl()}/${locale}/unsubscribe`

/** HTML для просмотра в админке: логотип — картинкой внутри страницы, а не вложением */
export async function newsletterPreview(c: NewsletterContent, locale: ContentLocale) {
  const { subject, html } = renderLetter(newsletterLetter(c, locale, sampleUnsubscribe(locale)))
  const logo = (await letterLogo()).content.toString('base64')
  return { subject, html: html.replace('src="cid:logo"', `src="data:image/png;base64,${logo}"`) }
}

/** Пробное письмо — на почту того, кто нажал; тема с пометкой «Пробное» */
export async function sendNewsletterTest(id: number, locale: ContentLocale, to: string) {
  const n = await loadNewsletter(id)
  const c = n.content[locale]
  if (!c?.subject) {
    throw createError({ statusCode: 400, message: 'На этом языке письма нет' })
  }
  if (!mailConfigured()) {
    throw createError({ statusCode: 503, message: 'Почта на сервере не настроена' })
  }
  const url = sampleUnsubscribe(locale)
  await sendLetter(to, newsletterLetter(c, locale, url, { test: true }), {
    headers: unsubscribeHeaders({ unsubscribeKey: '00000000-0000-4000-8000-000000000000' }),
  })
}

// ---------- Отправка (слой 4) ----------

/** Причины в журнале — их видит заказчица */
const SKIP_NO_TEXT = 'нет текста ни на его языке, ни на эстонском'
const SKIP_UNSUBSCRIBED = 'отписался до отправки'

/**
 * «Отправить подписчикам»: зафиксировать получателей и поставить письмо в очередь.
 * Получатели — лиды с рассылкой «да» и e-mail на этот момент. Возвращает, сколько в очереди.
 */
export async function startNewsletter(id: number): Promise<{ queued: number; skipped: number }> {
  const result = await useDb().transaction(async (tx) => {
    const [n] = await tx
      .select()
      .from(newsletters)
      .where(eq(newsletters.id, id))
      .for('update')
      .limit(1)
    if (!n) throw createError({ statusCode: 404, message: 'Письмо не найдено' })
    if (n.status !== 'draft') {
      throw createError({ statusCode: 409, message: 'Письмо уже отправляется или отправлено' })
    }
    const people = await tx
      .select({ id: leads.id, email: leads.email, locale: leads.locale })
      .from(leads)
      .where(and(eq(leads.marketing, 'yes'), isNotNull(leads.email)))
      .orderBy(asc(leads.id))
    const rows = people.map((p) => {
      const locale = newsletterLocaleFor(n.content, p.locale)
      return {
        newsletterId: id,
        leadId: p.id,
        email: p.email!,
        locale: locale ?? p.locale,
        status: locale ? ('queued' as const) : ('skipped' as const),
        error: locale ? null : SKIP_NO_TEXT,
      }
    })
    const queued = rows.filter((r) => r.status === 'queued').length
    if (!queued) {
      throw createError({
        statusCode: 400,
        message: 'Некому отправлять: нет подписчиков на языках этого письма',
      })
    }
    await tx.insert(newsletterSends).values(rows)
    await tx.update(newsletters).set({ status: 'sending' }).where(eq(newsletters.id, id))
    return { queued, skipped: rows.length - queued }
  })
  kickNewsletterQueue()
  return result
}

/** «Повторить неудачные»: не ушедшие — снова в очередь */
export async function retryNewsletterFailed(id: number): Promise<number> {
  const n = await useDb().transaction(async (tx) => {
    const back = await tx
      .update(newsletterSends)
      .set({ status: 'queued', error: null })
      .where(and(eq(newsletterSends.newsletterId, id), eq(newsletterSends.status, 'failed')))
      .returning({ id: newsletterSends.id })
    if (back.length) {
      await tx
        .update(newsletters)
        .set({ status: 'sending', sentAt: null })
        .where(eq(newsletters.id, id))
    }
    return back.length
  })
  if (n) kickNewsletterQueue()
  return n
}

/** Первую порцию — сразу, не дожидаясь задачи по расписанию */
function kickNewsletterQueue() {
  processNewsletterQueue().catch((e) => console.error('Рассылка: очередь остановилась', e))
}

let running = false

/** Отправить следующую порцию. Повторный запуск во время работы ничего не делает */
export async function processNewsletterQueue(): Promise<{ sent: number; failed: number }> {
  if (running) return { sent: 0, failed: 0 }
  running = true
  let sent = 0
  let failed = 0
  try {
    const db = useDb()
    const limit = Math.max(1, Number(useRuntimeConfig().newsletter.perMinute) || 60)
    const batch = await db
      .select({ send: newsletterSends, content: newsletters.content })
      .from(newsletterSends)
      .innerJoin(newsletters, eq(newsletters.id, newsletterSends.newsletterId))
      .where(and(eq(newsletterSends.status, 'queued'), eq(newsletters.status, 'sending')))
      .orderBy(asc(newsletterSends.id))
      .limit(limit)

    for (const { send, content } of batch) {
      const [lead] = send.leadId
        ? await db
            .select({ marketing: leads.marketing, unsubscribeKey: leads.unsubscribeKey })
            .from(leads)
            .where(eq(leads.id, send.leadId))
            .limit(1)
        : []
      if (!lead || lead.marketing !== 'yes') {
        await db
          .update(newsletterSends)
          .set({ status: 'skipped', error: SKIP_UNSUBSCRIBED })
          .where(eq(newsletterSends.id, send.id))
        continue
      }
      const c = content[send.locale]!
      try {
        await sendLetter(
          send.email,
          newsletterLetter(c, send.locale, unsubscribePageUrl({ ...lead, locale: send.locale })),
          { headers: unsubscribeHeaders(lead) },
        )
        await db
          .update(newsletterSends)
          .set({ status: 'sent', sentAt: new Date(), error: null })
          .where(eq(newsletterSends.id, send.id))
        sent++
      } catch (e) {
        await db
          .update(newsletterSends)
          .set({ status: 'failed', error: String((e as Error)?.message ?? e).slice(0, 300) })
          .where(eq(newsletterSends.id, send.id))
        failed++
      }
    }

    // Очередь письма пуста — «Отправлено»
    const touched = [...new Set(batch.map((b) => b.send.newsletterId))]
    for (const id of touched) {
      const [left] = await db
        .select({ n: count() })
        .from(newsletterSends)
        .where(and(eq(newsletterSends.newsletterId, id), eq(newsletterSends.status, 'queued')))
      if (!left?.n) {
        await db
          .update(newsletters)
          .set({ status: 'sent', sentAt: new Date() })
          .where(and(eq(newsletters.id, id), eq(newsletters.status, 'sending')))
      }
    }
  } finally {
    running = false
  }
  return { sent, failed }
}

/** Журнал отправки письма: строки и счётчики */
export async function loadNewsletterSends(
  id: number,
): Promise<{ sends: AdminNewsletterSend[]; counts: NewsletterSendCounts }> {
  const rows = await useDb()
    .select()
    .from(newsletterSends)
    .where(eq(newsletterSends.newsletterId, id))
    .orderBy(asc(newsletterSends.id))
  const counts = Object.fromEntries(
    newsletterSendStatuses.map((st) => [st, rows.filter((r) => r.status === st).length]),
  ) as NewsletterSendCounts
  return {
    counts,
    sends: rows.map((r) => ({
      id: r.id,
      leadId: r.leadId,
      email: r.email,
      locale: r.locale,
      status: r.status,
      error: r.error,
      sentAt: r.sentAt?.toISOString() ?? null,
    })),
  }
}
