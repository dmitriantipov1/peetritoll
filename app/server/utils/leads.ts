// Лиды (8.2): склейка контактов из заявок, автотеги, список и карточка для админки.
// Доступно в серверном коде без импорта. Типы и правила — shared/leads.ts.
import { and, desc, eq, inArray, isNotNull, ne, sql } from 'drizzle-orm'
import { leads, leadTags, requests, type LeadRow, type RequestRow } from '../db/schema'
import {
  autoTagFor,
  phoneKey,
  requestCategory,
  type AdminLead,
  type AdminLeadRow,
  type LeadCategory,
  type LeadInput,
  type LeadTagCount,
} from '#shared/leads'
import { ruFirst } from '#shared/requests'

type Db = ReturnType<typeof useDb>
type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]

// ---------- Склейка ----------

/** Автотег заявки: «бронь стола», «мероприятие: Ночь музеев», «Pakri Express» */
function requestTag(row: RequestRow): string {
  const d = row.details
  return autoTagFor(row.type, {
    topic: d.type === 'tour' ? d.topic : undefined,
    eventTitle: d.type === 'event' ? ruFirst(d.title) : undefined,
  })
}

/** Кто обратился — из заявки или заказа: этого хватает, чтобы найти или завести контакт */
export interface LeadContact {
  name: string
  email: string | null
  phone: string | null
  locale: RequestRow['locale']
  at: Date
  /** Галочку «согласен на рассылку» ставил сам человек на сайте */
  optIn: boolean
  /** Где дал согласие: «заявка № 1008», «заказ № 2001» */
  source: string
  tag: string
  /** Выделить в админке как нового (8.2): contact — только если контакта ещё не было, message — и
   *  знакомого тоже («Написать нам» в базе не хранится), none — внёс сотрудник */
  notice: 'contact' | 'message' | 'none'
}

/**
 * Найти контакт или завести новый (8.2), поставить автотег. Возвращает id контакта.
 * Ключ склейки — почта; без почты — телефон. Если почта есть, но новая, а телефон совпал
 * с чужим контактом, — это новый контакт и «возможный дубль»: склеивать по одному телефону
 * людей с разными почтами нельзя, это может быть семья с общим номером.
 */
export async function upsertLead(tx: Tx, c: LeadContact): Promise<number> {
  const key = phoneKey(c.phone)
  let lead: LeadRow | undefined
  if (c.email) {
    ;[lead] = await tx.select().from(leads).where(eq(leads.email, c.email)).limit(1)
  } else if (key) {
    ;[lead] = await tx
      .select()
      .from(leads)
      .where(eq(leads.phoneKey, key))
      .orderBy(desc(leads.lastEventAt))
      .limit(1)
  }

  const marketing = c.optIn
    ? { marketing: 'yes' as const, marketingAt: c.at, marketingSource: c.source }
    : {}

  if (!lead) {
    ;[lead] = await tx
      .insert(leads)
      .values({
        name: c.name,
        email: c.email,
        phone: c.phone,
        phoneKey: key,
        locale: c.locale,
        lastEventAt: c.at,
        createdAt: c.at,
        newAt: c.notice === 'none' ? null : c.at,
        ...marketing,
      })
      .returning()
  } else {
    // Дополняем пустое, но не переписываем то, что персонал мог поправить руками
    const later = c.at >= lead.lastEventAt
    await tx
      .update(leads)
      .set({
        phone: lead.phone ?? c.phone,
        phoneKey: lead.phoneKey ?? key,
        email: lead.email ?? c.email,
        // Ещё не просмотрен — оставляем, с какого момента ждёт
        ...(c.notice === 'message' ? { newAt: lead.newAt ?? c.at } : {}),
        ...(later ? { locale: c.locale, lastEventAt: c.at } : {}),
        // Согласие не снимаем: отказ от рассылки — только явный
        ...(c.optIn && lead.marketing !== 'yes' ? marketing : {}),
      })
      .where(eq(leads.id, lead.id))
  }

  await tx
    .insert(leadTags)
    .values({ leadId: lead!.id, tag: c.tag, auto: true })
    .onConflictDoUpdate({ target: [leadTags.leadId, leadTags.tag], set: { auto: true } })
  return lead!.id
}

/** Привязать заявку к контакту. Согласие на рассылку переносим только из заявки с сайта */
export async function linkRequestToLead(tx: Tx, row: RequestRow): Promise<number> {
  const leadId = await upsertLead(tx, {
    name: row.name,
    email: row.email,
    phone: row.phone,
    locale: row.locale,
    at: row.createdAt,
    // Без почты рассылку слать некуда — согласие не ставим (14.12.2026)
    optIn: row.source === 'site' && row.marketingOptIn && !!row.email,
    source: `заявка № ${row.id}`,
    tag: requestTag(row),
    notice: row.source === 'site' ? 'contact' : 'none',
  })
  await tx.update(requests).set({ leadId }).where(eq(requests.id, row.id))
  return leadId
}

/** Привязать заявки, у которых контакта ещё нет (заведены до лидов), — по порядку поступления */
export async function linkOrphanRequests(): Promise<number> {
  const orphans = await useDb()
    .select()
    .from(requests)
    .where(sql`${requests.leadId} is null`)
    .orderBy(requests.createdAt, requests.id)
  for (const row of orphans) {
    await useDb().transaction((tx) => linkRequestToLead(tx, row))
  }
  return orphans.length
}

// ---------- Для админки ----------

interface LeadStats {
  events: number
  categories: LeadCategory[]
}

/** Сколько заявок у каждого контакта и каких категорий */
async function statsFor(ids: number[]): Promise<Map<number, LeadStats>> {
  const result = new Map<number, LeadStats>()
  if (!ids.length) return result
  const rows = await useDb()
    .select({ leadId: requests.leadId, type: requests.type, n: sql<number>`count(*)::int` })
    .from(requests)
    .where(inArray(requests.leadId, ids))
    .groupBy(requests.leadId, requests.type)
  for (const r of rows) {
    const s = result.get(r.leadId!) ?? { events: 0, categories: [] }
    s.events += r.n
    const cat = requestCategory[r.type]
    if (!s.categories.includes(cat)) s.categories.push(cat)
    result.set(r.leadId!, s)
  }
  return result
}

/** Телефоны, которые есть больше чем у одного контакта */
async function dupePhones(): Promise<Set<string>> {
  const rows = await useDb()
    .select({ key: leads.phoneKey })
    .from(leads)
    .where(isNotNull(leads.phoneKey))
    .groupBy(leads.phoneKey)
    .having(sql`count(*) > 1`)
  return new Set(rows.map((r) => r.key!))
}

function toRow(
  lead: LeadRow & { tags: { tag: string; auto: boolean }[] },
  stats: LeadStats | undefined,
  dupes: Set<string>,
): AdminLeadRow {
  return {
    id: lead.id,
    name: lead.name,
    email: lead.email,
    phone: lead.phone,
    locale: lead.locale,
    marketing: lead.marketing,
    marketingAt: lead.marketingAt?.toISOString() ?? null,
    // Сначала автотеги — откуда пришёл человек, потом свои
    tags: [...lead.tags]
      .sort((a, b) => Number(b.auto) - Number(a.auto) || a.tag.localeCompare(b.tag, 'ru'))
      .map(({ tag, auto }) => ({ tag, auto })),
    categories: stats?.categories ?? [],
    events: stats?.events ?? 0,
    lastEventAt: lead.lastEventAt.toISOString(),
    createdAt: lead.createdAt.toISOString(),
    possibleDupe: !!lead.phoneKey && dupes.has(lead.phoneKey),
    fresh: !lead.newAt ? null : lead.newAt > lead.createdAt ? 'message' : 'contact',
  }
}

/** Сколько контактов ждут внимания — счётчик в меню */
export async function countNewLeads(): Promise<number> {
  return await useDb().$count(leads, isNotNull(leads.newAt))
}

/** Контакты просмотрены: отметка «новый» снимается для всех сотрудников */
export async function markLeadsSeen(ids: number[]) {
  // Не трогаем updatedAt: сам контакт не менялся
  await useDb()
    .update(leads)
    .set({ newAt: null, updatedAt: sql`${leads.updatedAt}` })
    .where(and(inArray(leads.id, ids), isNotNull(leads.newAt)))
}

/** Все контакты: сначала с последним обращением */
export async function loadLeadList(): Promise<AdminLeadRow[]> {
  const list = await useDb().query.leads.findMany({
    with: { tags: true },
    orderBy: [desc(leads.lastEventAt)],
  })
  const [stats, dupes] = await Promise.all([statsFor(list.map((l) => l.id)), dupePhones()])
  return list.map((l) => toRow(l, stats.get(l.id), dupes))
}

/** Для выгрузки в Excel: строки списка по номерам (порядок — как в списке) и откуда согласие */
export async function loadLeadsForExport(
  ids: number[],
): Promise<(AdminLeadRow & { marketingSource: string | null })[]> {
  if (!ids.length) return []
  const list = await useDb().query.leads.findMany({
    where: inArray(leads.id, ids),
    with: { tags: true },
    orderBy: [desc(leads.lastEventAt)],
  })
  const [stats, dupes] = await Promise.all([statsFor(list.map((l) => l.id)), dupePhones()])
  return list.map((l) => ({
    ...toRow(l, stats.get(l.id), dupes),
    marketingSource: l.marketingSource,
  }))
}

/** Карточка: контакт, события, согласия, возможные дубли */
export async function loadLead(id: number): Promise<AdminLead> {
  const lead = await useDb().query.leads.findFirst({
    where: eq(leads.id, id),
    with: { tags: true },
  })
  if (!lead) throw createError({ statusCode: 404, message: 'Контакт не найден' })

  const events = await useDb()
    .select()
    .from(requests)
    .where(eq(requests.leadId, id))
    .orderBy(desc(requests.createdAt))
  const others = lead.phoneKey
    ? await useDb()
        .select()
        .from(leads)
        .where(and(eq(leads.phoneKey, lead.phoneKey), ne(leads.id, id)))
    : []
  const [stats, dupes, otherStats] = await Promise.all([
    statsFor([id]),
    dupePhones(),
    statsFor(others.map((o) => o.id)),
  ])

  const consented = events.find((e) => e.consentAt && e.policyVersion)
  return {
    ...toRow(lead, stats.get(id), dupes),
    marketingSource: lead.marketingSource,
    history: events.map((e) => ({
      requestId: e.id,
      type: e.type,
      status: e.status,
      createdAt: e.createdAt.toISOString(),
      visitDate: e.visitDate,
      visitTime: e.visitTime,
      guests: e.guests,
      summary: requestSummary(e),
      comment: e.comment,
    })),
    consent: consented
      ? {
          at: consented.consentAt!.toISOString(),
          requestId: consented.id,
          policyVersion: consented.policyVersion!,
        }
      : null,
    dupes: others.map((o) => ({
      id: o.id,
      name: o.name,
      email: o.email,
      phone: o.phone,
      events: otherStats.get(o.id)?.events ?? 0,
    })),
  }
}

/** Все теги с числом контактов — подсказка при вводе и фильтр в списке */
export async function loadLeadTags(): Promise<LeadTagCount[]> {
  const rows = await useDb()
    .select({
      tag: leadTags.tag,
      auto: sql<boolean>`bool_or(${leadTags.auto})`,
      count: sql<number>`count(*)::int`,
    })
    .from(leadTags)
    .groupBy(leadTags.tag)
    .orderBy(desc(sql`count(*)`), leadTags.tag)
  return rows
}

/**
 * Сохранить контакт: имя, почта, телефон, язык, свои теги; отписать от рассылки.
 * Включить рассылку нельзя — только сам гость (8.2). Автотеги не трогаем.
 */
export async function saveLead(id: number, input: LeadInput) {
  const [lead] = await useDb().select().from(leads).where(eq(leads.id, id)).limit(1)
  if (!lead) throw createError({ statusCode: 404, message: 'Контакт не найден' })

  const key = phoneKey(input.phone)
  if (!input.email && !key) {
    throw createError({
      statusCode: 400,
      message: 'Нужна почта или телефон',
      data: { issues: [{ path: 'email', message: 'Нужна почта или телефон' }] },
    })
  }
  if (input.email && input.email !== lead.email) {
    const [taken] = await useDb()
      .select({ id: leads.id })
      .from(leads)
      .where(eq(leads.email, input.email))
      .limit(1)
    if (taken) {
      throw createError({
        statusCode: 409,
        message: `Почта ${input.email} уже у другого контакта`,
        data: { issues: [{ path: 'email', message: 'Эта почта уже у другого контакта' }] },
      })
    }
  }

  await useDb().transaction(async (tx) => {
    await tx
      .update(leads)
      .set({
        name: input.name,
        email: input.email,
        phone: input.phone,
        phoneKey: key,
        locale: input.locale,
        ...(input.marketingOff && lead.marketing !== 'no'
          ? {
              marketing: 'no' as const,
              marketingAt: new Date(),
              marketingSource: 'отписан сотрудником',
            }
          : {}),
      })
      .where(eq(leads.id, id))

    const autoTags = (
      await tx
        .select()
        .from(leadTags)
        .where(and(eq(leadTags.leadId, id), eq(leadTags.auto, true)))
    ).map((t) => t.tag)
    // Свои теги заменяем целиком; совпавший с автотегом не дублируем
    await tx.delete(leadTags).where(and(eq(leadTags.leadId, id), eq(leadTags.auto, false)))
    const manual = [...new Set(input.tags.map((t) => t.trim()))].filter(
      (t) => t && !autoTags.includes(t),
    )
    if (manual.length) {
      await tx.insert(leadTags).values(manual.map((tag) => ({ leadId: id, tag, auto: false })))
    }
  })
}

/** Контакт заявки для её карточки: имя, сколько обращений, теги */
export async function leadForRequest(leadId: number | null) {
  if (!leadId) return null
  const lead = await useDb().query.leads.findFirst({
    where: eq(leads.id, leadId),
    with: { tags: true },
  })
  if (!lead) return null
  const stats = (await statsFor([leadId])).get(leadId)
  return {
    id: lead.id,
    name: lead.name,
    events: stats?.events ?? 0,
    since: lead.createdAt.toISOString(),
    tags: lead.tags.filter((t) => t.auto).map((t) => t.tag),
  }
}
