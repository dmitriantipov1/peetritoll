// Подписка на рассылку с сайта (8.2, double opt-in). Доступно в серверном коде без импорта.
//
// 1. requestSubscription: запись с хэшем ссылки и письмо гостю на его языке. Лида ещё нет.
// 2. confirmSubscription: гость нажал «Подтвердить» на странице из письма — запись подтверждена,
//    у контакта (найденного по почте или нового) рассылка «да», автотег «подписка с сайта».
//
// 3. unsubscribe (этап 5, 14.12.2026): ссылка «Отписаться» из письма рассылки — рассылка «нет».
//    Страница сайта с кнопкой (почтовые сканеры открывают ссылки сами) и «в один клик» для
//    почтовых программ по заголовку List-Unsubscribe (RFC 8058).
//
// Ответ формы всегда одинаковый — и для нового адреса, и для уже подписанного: по форме
// нельзя узнать, подписан ли чужой адрес.
import { createHash, randomBytes } from 'node:crypto'
import { and, eq, gt, isNull } from 'drizzle-orm'
import { leads, leadTags, subscriptions } from '../db/schema'
import type { ContentLocale } from '#shared/locales'
import { PRIVACY_POLICY_VERSION } from '#shared/requests'
import {
  SUBSCRIBE_LINK_HOURS,
  SUBSCRIBE_RESEND_MINUTES,
  UNSUBSCRIBE_SOURCE,
  type SubscribeConfirmResult,
  type UnsubscribeResult,
} from '#shared/subscriptions'
import type { Letter } from './mail-layout'

/** Автотег подписчика (8.2): по нему отбирают контакты — менять осторожно */
export const SUBSCRIBE_TAG = 'подписка с сайта'

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex')

/** Письмо «Подтвердите подписку» — HTML в стиле сайта с кнопкой (mail-layout.ts) */
const words: Record<
  ContentLocale,
  { subject: string; hello: string; text: string; ask: string; button: string; note: string }
> = {
  ru: {
    subject: 'Подтвердите подписку — Tavern Peetri Toll',
    hello: 'Здравствуйте!',
    text: 'Кто-то, вероятно вы, подписал этот адрес на новости и приглашения таверны-музея Peetri Toll в Палдиски.',
    ask: 'Чтобы подписка заработала, откройте ссылку и нажмите «Подтвердить подписку»:',
    button: 'Подтвердить подписку',
    note: `Ссылка действует ${SUBSCRIBE_LINK_HOURS} часов. Если вы не подписывались, просто не обращайте внимания на это письмо — без подтверждения мы ничего не пришлём.`,
  },
  et: {
    subject: 'Kinnitage uudiskirja tellimine — Tavern Peetri Toll',
    hello: 'Tere!',
    text: 'Keegi, tõenäoliselt teie, tellis sellele aadressile Paldiski kõrtsi-muuseumi Peetri Toll uudised ja kutsed.',
    ask: 'Tellimuse kinnitamiseks avage link ja vajutage „Kinnitan tellimuse“:',
    button: 'Kinnitan tellimuse',
    note: `Link kehtib ${SUBSCRIBE_LINK_HOURS} tundi. Kui te ei tellinud, jätke see kiri lihtsalt tähelepanuta — ilma kinnituseta me teile midagi ei saada.`,
  },
  en: {
    subject: 'Confirm your subscription — Tavern Peetri Toll',
    hello: 'Hello!',
    text: 'Someone, probably you, subscribed this address to news and invitations from the Peetri Toll tavern and museum in Paldiski.',
    ask: 'To start the subscription, open the link and press “Confirm subscription”:',
    button: 'Confirm subscription',
    note: `The link is valid for ${SUBSCRIBE_LINK_HOURS} hours. If you did not subscribe, just ignore this email — without confirmation we will not send you anything.`,
  },
}

export function subscribeLetter(locale: ContentLocale, link: string): Letter {
  const w = words[locale]
  return {
    locale,
    subject: w.subject,
    title: w.subject.split(' — ')[0]!,
    greeting: w.hello,
    blocks: [
      { kind: 'text', text: w.text },
      { kind: 'text', text: w.ask },
      { kind: 'button', label: w.button, url: link },
      { kind: 'note', text: w.note },
    ],
  }
}

/**
 * Принять адрес из формы. Уже подписан — письмо не шлём. Письмо на этот адрес уходило
 * недавно — второе не шлём (ссылка из первого ещё действует). Не удалось отправить — ошибка:
 * гость должен знать, что письма не будет.
 */
export async function requestSubscription(email: string, locale: ContentLocale) {
  const db = useDb()
  const [lead] = await db
    .select({ marketing: leads.marketing })
    .from(leads)
    .where(eq(leads.email, email))
    .limit(1)
  if (lead?.marketing === 'yes') return

  const since = new Date(Date.now() - SUBSCRIBE_RESEND_MINUTES * 60_000)
  const [recent] = await db
    .select({ id: subscriptions.id })
    .from(subscriptions)
    .where(
      and(
        eq(subscriptions.email, email),
        isNull(subscriptions.confirmedAt),
        gt(subscriptions.createdAt, since),
      ),
    )
    .limit(1)
  if (recent) return

  if (!mailConfigured()) {
    throw createError({ statusCode: 503, message: 'Почта на сервере не настроена' })
  }

  const token = randomBytes(24).toString('base64url')
  const [row] = await db
    .insert(subscriptions)
    .values({
      email,
      locale,
      tokenHash: hashToken(token),
      policyVersion: PRIVACY_POLICY_VERSION,
      expiresAt: new Date(Date.now() + SUBSCRIBE_LINK_HOURS * 3600_000),
    })
    .returning({ id: subscriptions.id })

  const link = `${siteUrl()}/${locale}/subscribe?token=${token}`
  try {
    await sendLetter(email, subscribeLetter(locale, link))
  } catch (e) {
    console.error(`Подписка № ${row!.id}: письмо не ушло`, e)
    // Письма нет — и записи не нужно: иначе следующая попытка упрётся в «недавно отправляли»
    await db.delete(subscriptions).where(eq(subscriptions.id, row!.id))
    throw createError({
      statusCode: 503,
      message: 'Не удалось отправить письмо. Попробуйте позже',
    })
  }
}

/** Гость нажал «Подтвердить подписку» на странице из письма */
export async function confirmSubscription(token: string): Promise<SubscribeConfirmResult> {
  return await useDb().transaction(async (tx) => {
    const [sub] = await tx
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.tokenHash, hashToken(token)))
      .for('update')
      .limit(1)
    if (!sub) return 'unknown'
    if (sub.confirmedAt) return 'already'
    if (sub.expiresAt < new Date()) return 'expired'

    const now = new Date()
    const marketing = {
      marketing: 'yes' as const,
      marketingAt: now,
      marketingSource: `подписка с сайта № ${sub.id}`,
    }
    let [lead] = await tx.select().from(leads).where(eq(leads.email, sub.email)).limit(1)
    if (lead) {
      // Язык писем — последний, на котором человек к нам обращался; подписка — тоже обращение
      await tx
        .update(leads)
        .set({ ...marketing, locale: sub.locale, lastEventAt: now })
        .where(eq(leads.id, lead.id))
    } else {
      // Имени подписчик не оставлял — в списке лидов его видно по почте
      ;[lead] = await tx
        .insert(leads)
        .values({
          name: sub.email,
          email: sub.email,
          locale: sub.locale,
          lastEventAt: now,
          createdAt: now,
          newAt: now,
          ...marketing,
        })
        .returning()
    }
    await tx
      .insert(leadTags)
      .values({ leadId: lead!.id, tag: SUBSCRIBE_TAG, auto: true })
      .onConflictDoUpdate({ target: [leadTags.leadId, leadTags.tag], set: { auto: true } })
    await tx
      .update(subscriptions)
      .set({ confirmedAt: now, leadId: lead!.id })
      .where(eq(subscriptions.id, sub.id))
    return 'confirmed'
  })
}

// ---------- Отписка ----------

/** Страница сайта с кнопкой «Отписаться» — ссылка в тексте письма */
export function unsubscribePageUrl(lead: { locale: ContentLocale; unsubscribeKey: string }) {
  return `${siteUrl()}/${lead.locale}/unsubscribe?key=${lead.unsubscribeKey}`
}

/**
 * Заголовки письма рассылки: почтовые программы показывают свою кнопку «Отписаться»
 * и отписывают одним POST без страницы (RFC 8058)
 */
export function unsubscribeHeaders(lead: { unsubscribeKey: string }): Record<string, string> {
  return {
    'List-Unsubscribe': `<${siteUrl()}/api/site/unsubscribe?key=${lead.unsubscribeKey}>`,
    'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
  }
}

/** Отписать по ключу из письма: рассылка «нет», когда и откуда — в лиде */
export async function unsubscribe(key: string): Promise<UnsubscribeResult> {
  const [lead] = await useDb()
    .select({ id: leads.id, marketing: leads.marketing })
    .from(leads)
    .where(eq(leads.unsubscribeKey, key))
    .limit(1)
  if (!lead) return 'unknown'
  if (lead.marketing === 'no') return 'already'
  await useDb()
    .update(leads)
    .set({ marketing: 'no', marketingAt: new Date(), marketingSource: UNSUBSCRIBE_SOURCE })
    .where(eq(leads.id, lead.id))
  return 'done'
}
