// Заявки (7.1, 7.2, 8.1): создание со снимком цен, смена статуса, правка — всё с записью в историю.
// Доступно в серверном коде без импорта. Виды, статусы и проверка данных — shared/requests.ts.
//
// Цены считает сервер по каталогу и меню дня: цифрам из браузера не верим.
// Сроки (предзаказ на сегодня, за сколько дней банкет) проверят формы сайта — шаг 2.
import type { Attribution } from '#shared/attribution'
import { and, desc, eq, inArray, ne, sql } from 'drizzle-orm'
import {
  catalogDishes,
  groupMenus,
  lunchDays,
  lunchDayTranslations,
  materialEvents,
  materials,
  requestHistory,
  requests,
  users,
  type RequestRow,
  type UserRow,
} from '../db/schema'
import type { Localized } from '#shared/menu'
import { accessTo, allows } from '#shared/access'
import { formatPrice } from '#shared/money'
import { dishWords, plural } from '#shared/plural'
import {
  PRIVACY_POLICY_VERSION,
  banquetOccasionNames,
  lunchItems,
  lunchModeNames,
  requestLetterOnSave,
  requestSection,
  requestTypes,
  ruFirst,
  tableOccasionNames,
  tourInterest,
  type TourTopic,
  type AdminRequest,
  type AdminRequestRow,
  type RequestSave,
  type RequestType,
  type RequestCalc,
  type RequestCalcLine,
  type RequestChange,
  type RequestDetails,
  type RequestInput,
  type RequestPatch,
  type RequestSource,
  type RequestStatus,
} from '#shared/requests'
import type { CatalogKind } from '#shared/catalog'
import type { TourRef } from '#shared/tours'
import { groupLeadOk, groupMenuTitles } from '#shared/group-menus'
import { contentLocales, type ContentLocale } from '#shared/locales'
import { eventPlacesLeft, materialStatus } from '#shared/materials'
import { preorderDates, preorderTimes } from '#shared/lunch'
import { bookingTimes, isBanquetSize } from '#shared/table-booking'
import { banquetRequestProblem } from '#shared/catalog'
import { timeInTallinn, todayInTallinn } from '#shared/dates'

type Db = ReturnType<typeof useDb>
type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]

function bad(message: string, path?: string): never {
  throw createError({
    statusCode: 400,
    message,
    data: path ? { issues: [{ path, message }] } : undefined,
  })
}

function byLocale<T extends { locale: string }, K extends keyof T>(rows: T[], key: K) {
  const result: Localized<string> = {}
  for (const r of rows) result[r.locale as keyof Localized<string>] = String(r[key])
  return result
}

// ---------- Снимок цен ----------

/** Банкет: блюда каталога, цена и названия на момент отправки */
async function catalogCalc(
  kind: CatalogKind,
  items: { dishId: number; qty: number }[],
  source: RequestSource,
): Promise<RequestCalc> {
  const ids = [...new Set(items.map((i) => i.dishId))]
  const dishes = ids.length
    ? await useDb().query.catalogDishes.findMany({
        where: inArray(catalogDishes.id, ids),
        with: { translations: true, category: { with: { translations: true } } },
      })
    : []
  const found = new Map(dishes.map((d) => [d.id, d]))

  const lines: RequestCalcLine[] = []
  for (const item of items) {
    const dish = found.get(item.dishId)
    if (!dish || dish.category.kind !== kind) bad('В расчёте блюдо, которого нет в меню', 'items')
    // С сайта — только то, что можно заказать; персонал может внести и снятое блюдо
    if (source === 'site' && !dish.isAvailable) {
      bad('Одно из блюд сейчас нельзя заказать — обновите страницу', 'items')
    }
    const same = lines.find((l) => l.ref.kind === 'catalog' && l.ref.dishId === dish.id)
    if (same) {
      same.qty += item.qty
      continue
    }
    lines.push({
      ref: { kind: 'catalog', dishId: dish.id },
      names: byLocale(dish.translations, 'name'),
      category: byLocale(dish.category.translations, 'name'),
      priceCents: dish.priceCents,
      qty: item.qty,
      unit: dish.unit,
    })
  }
  return finishCalc(lines)
}

/** Обед: суп и горячее — по меню и ценам выбранного дня */
async function lunchCalc(
  date: string,
  items: Record<(typeof lunchItems)[number], number>,
): Promise<RequestCalc> {
  const [day] = await useDb().select().from(lunchDays).where(eq(lunchDays.date, date)).limit(1)
  if (!day) bad('На этот день меню дня нет', 'visitDate')
  const translations = await useDb()
    .select()
    .from(lunchDayTranslations)
    .where(eq(lunchDayTranslations.date, date))

  const names = {
    soup: byLocale(
      translations.filter((t) => t.soup),
      'soup',
    ),
    main: byLocale(
      translations.filter((t) => t.main),
      'main',
    ),
  }
  const price = { soup: day.soupCents, main: day.mainCents }

  const lines: RequestCalcLine[] = []
  for (const item of lunchItems) {
    if (!items[item]) continue
    const cents = price[item]
    if (cents === null) bad('На этот день такой позиции нет — обновите страницу', 'items')
    lines.push({
      ref: { kind: 'lunch', item },
      names: names[item],
      category: null,
      priceCents: cents,
      qty: items[item],
    })
  }
  return finishCalc(lines)
}

/**
 * Группа: выбранный обед «Трапез групп» — цена с человека × число людей.
 * Обед не выбран — расчёт пустой: обсудят по телефону.
 */
async function groupCalc(
  menuId: number | null,
  guests: number,
  source: RequestSource,
): Promise<RequestCalc> {
  if (menuId === null) return finishCalc([])
  const menu = await findGroupMenu(menuId)
  if (!menu) bad('Такого обеда нет — обновите страницу', 'menuId')
  // С сайта — только показанные обеды; персонал может внести и скрытый
  if (source === 'site' && !menu.isVisible) {
    bad('Этот обед сейчас не заказать — обновите страницу', 'menuId')
  }
  return finishCalc([
    {
      ref: { kind: 'groupMenu', menuId: menu.id },
      names: menu.names,
      category: Object.fromEntries(
        contentLocales.map((l) => [l, groupMenuTitles[l](menu.number)]),
      ) as Localized<string>,
      priceCents: menu.priceCents,
      qty: guests,
    },
  ])
}

function finishCalc(lines: RequestCalcLine[]): RequestCalc {
  return {
    lines,
    totalCents: lines.reduce((sum, l) => sum + l.priceCents * l.qty, 0),
    pricedAt: new Date().toISOString(),
  }
}

/**
 * Запись на мероприятие: оно есть, это мероприятие. С сайта — ещё и запись открыта,
 * мероприятие на сайте сейчас (не запланировано, не прошло) и на языке формы.
 * Лимит мест проверяет checkEventPlaces — внутри транзакции записи.
 */
async function eventDetails(
  materialId: number,
  source: RequestSource,
  locale: ContentLocale,
): Promise<RequestDetails> {
  const material = await useDb().query.materials.findFirst({
    where: eq(materials.id, materialId),
    with: { translations: true, event: true },
  })
  if (!material || material.type !== 'event' || !material.event) {
    bad('Мероприятие не найдено', 'materialId')
  }
  if (source === 'site') {
    const status = materialStatus({
      state: material.state,
      publishAt: material.publishAt?.toISOString() ?? null,
      event: material.event,
    })
    if (
      status !== 'published' ||
      !material.locales.includes(locale) ||
      !material.event.registrationOpen ||
      material.event.noPlaces ||
      material.event.date < todayInTallinn()
    ) {
      bad('Запись на это мероприятие закрыта', 'materialId')
    }
  }
  return { type: 'event', materialId, title: byLocale(material.translations, 'title') }
}

/** Записано человек на мероприятие: заявки «Мероприятие», кроме отменённых */
export async function eventPlacesTaken(db: Tx | Db, materialId: number) {
  const [row] = await db
    .select({ n: sql<number>`coalesce(sum(${requests.guests}), 0)::int` })
    .from(requests)
    .where(
      and(
        eq(requests.type, 'event'),
        sql`(${requests.details}->>'materialId')::int = ${materialId}`,
        ne(requests.status, 'cancelled'),
      ),
    )
  return row?.n ?? 0
}

/**
 * Хватит ли мест (7.2). Строку мероприятия блокируем до конца транзакции: две записи
 * одновременно на последние места не пройдут обе. Персонал может записать сверх лимита.
 */
async function checkEventPlaces(tx: Tx, materialId: number, guests: number) {
  const [ev] = await tx
    .select({ capacity: materialEvents.capacity })
    .from(materialEvents)
    .where(eq(materialEvents.materialId, materialId))
    .for('update')
  const left = eventPlacesLeft(ev?.capacity ?? null, await eventPlacesTaken(tx, materialId))
  if (left === null || guests <= left) return
  bad(
    left === 0
      ? 'Мест больше нет — запись закрыта'
      : `Осталось мест: ${left} — уменьшите число человек или позвоните нам`,
    'guests',
  )
}

// ---------- Создание ----------

export interface CreateRequestOptions {
  source: RequestSource
  /** Кто внёс (заявка из админки) */
  userId?: number
  /** Галочка согласия на обработку в форме (8.1). С сайта без неё заявку не принимаем */
  consent?: boolean
  /** Отправить письмо и Telegram (5.4). По умолчанию — да */
  notify?: boolean
  /** Откуда пришёл гость (8.10) — только с сайта */
  attribution?: Attribution | null
}

/**
 * Предзаказ обеда с сайта: включён ли предзаказ, можно ли заказать на этот день и время.
 * Те же правила, что в форме (shared/lunch.ts): форма могла быть открыта со вчерашнего дня.
 */
async function checkLunchPreorder(date: string, time: string, now = new Date()) {
  const settings = await readLunchSettings()
  if (!settings.visible || !settings.acceptPreorders) {
    bad('Предзаказ обедов сейчас не принимается')
  }
  const today = todayInTallinn(now)
  const nowTime = timeInTallinn(now)
  if (!preorderDates(today, nowTime, settings).includes(date)) {
    bad('На этот день заказать уже нельзя — обновите страницу', 'visitDate')
  }
  if (!preorderTimes(date, today, nowTime, settings).includes(time)) {
    bad('На это время заказать нельзя — выберите другое', 'visitTime')
  }
}

/** Запрос группы с сайта: не меньше минимума человек и не позже срока заказа (shared/group-menus.ts) */
async function checkGroupRequest(guests: number, date: string | null, time: string | null) {
  const settings = await readGroupSettings()
  if (guests < settings.minPeople) {
    bad(`Групповой обед — от ${settings.minPeople} человек`, 'guests')
  }
  if (!groupLeadOk(date, time, settings.leadHours)) {
    bad(
      `Заказ принимаем не позже чем за ${settings.leadHours} ч до приезда — выберите дату позже или позвоните нам`,
      'visitDate',
    )
  }
}

/** Запрос банкета с сайта (7.1): вместимость зала и срок в днях — из настроек банкета */
async function checkBanquetRequest(guests: number, date: string) {
  const settings = await readCatalogSettings('banquet')
  const problem = banquetRequestProblem(guests, date, todayInTallinn(), settings)
  if (problem === 'capacity') {
    bad(
      `В зале — от ${settings.capacityMin} до ${settings.capacityMax} гостей. Для другого числа позвоните нам`,
      'guests',
    )
  }
  if (problem === 'lead') {
    bad(
      `Запрос принимаем не позже чем за ${settings.leadDays} дн. до события — выберите дату позже или позвоните нам`,
      'visitDate',
    )
  }
}

/**
 * Заявка на экскурсию с сайта («Экскурсии и поездки», 7.2): дата необязательна (20.11.2026), но не в прошлом;
 * Pakri Express — только если его раздел включён (ждёт условий заказчицы).
 */
async function checkTourRequest(date: string | null, topic: TourTopic, locale: ContentLocale) {
  if (date && date < todayInTallinn()) bad('Эта дата уже прошла — выберите другую', 'visitDate')
  if (topic === 'pakri') {
    const { pakri } = await readSections()
    if (!pakri.enabled || !pakri.locales[locale]) {
      bad('Поездки Pakri Express сейчас не принимаем — выберите другое', 'topic')
    }
  }
}

/**
 * Экскурсионная программа заявки (20.11.2026) — снимком названия. С сайта — только программа
 * «на сайте»; из админки — любая заведённая.
 */
async function tourProgram(
  topic: TourTopic,
  programId: number | null,
  source: RequestSource,
): Promise<TourRef | undefined> {
  if (topic !== 'program') return undefined
  const program = programId ? await findTourRef(programId, source === 'site') : null
  if (!program) bad('Выберите программу из списка', 'topic')
  return program
}

/**
 * Бронь стола с сайта (7.1): по часам работы и особым дням, не позже чем за N минут до закрытия,
 * не раньше чем через N часов; от N гостей — это банкет. Те же правила, что в форме
 * (shared/table-booking.ts). Персонал из админки может записать любую бронь.
 */
async function checkTableBooking(date: string, time: string, guests: number) {
  const { hours } = await loadContacts()
  if (isBanquetSize(guests, hours)) {
    bad(
      `Для компании от ${hours.banquetFromGuests} гостей — запрос на банкет или звонок нам`,
      'guests',
    )
  }
  if (!bookingTimes(date, hours).includes(time)) {
    bad('На это время онлайн-бронь недоступна — выберите другое или позвоните нам', 'visitTime')
  }
}

/** Новая заявка: снимок цен, согласие, запись «поступила» в историю. Возвращает номер */
export async function createRequest(input: RequestInput, opts: CreateRequestOptions) {
  if (opts.source === 'site' && !opts.consent) {
    bad('Нужно согласие на обработку данных', 'consent')
  }

  let details: RequestDetails
  let calc: RequestCalc | null = null
  let visitDate: string | null = null
  let visitTime: string | null = null
  let guests: number | null = null

  switch (input.type) {
    case 'table':
      if (opts.source === 'site')
        await checkTableBooking(input.visitDate, input.visitTime, input.guests)
      details = { type: 'table', occasion: input.occasion }
      ;({ visitDate, visitTime, guests } = input)
      break
    case 'banquet':
      // С сайта — вместимость и срок; персонал может записать любой банкет
      if (opts.source === 'site') await checkBanquetRequest(input.guests, input.visitDate)
      details = { type: 'banquet', occasion: input.occasion, setTier: input.setTier }
      calc = await catalogCalc('banquet', input.items, opts.source)
      ;({ visitDate, visitTime, guests } = input)
      break
    case 'group':
      // С сайта — минимум человек и срок заказа из настроек; персонал может записать любую группу
      if (opts.source === 'site')
        await checkGroupRequest(input.guests, input.visitDate, input.visitTime)
      details = { type: 'group', agency: input.agency, menuId: input.menuId }
      calc = await groupCalc(input.menuId, input.guests, opts.source)
      ;({ visitDate, visitTime, guests } = input)
      break
    case 'lunch':
      // С сайта — по правилам предзаказа (7.1); персонал может записать обед на любой день
      if (opts.source === 'site') await checkLunchPreorder(input.visitDate, input.visitTime)
      details = { type: 'lunch', mode: input.mode }
      calc = await lunchCalc(input.visitDate, input.items)
      ;({ visitDate, visitTime } = input)
      break
    case 'tour':
      if (opts.source === 'site') await checkTourRequest(input.visitDate, input.topic, input.locale)
      details = {
        type: 'tour',
        topic: input.topic,
        program: await tourProgram(input.topic, input.programId, opts.source),
      }
      ;({ visitDate, guests } = input)
      break
    case 'event':
      details = await eventDetails(input.materialId, opts.source, input.locale)
      guests = input.guests
      break
  }

  const now = new Date()
  const id = await useDb().transaction(async (tx) => {
    if (input.type === 'event' && opts.source === 'site') {
      await checkEventPlaces(tx, input.materialId, input.guests)
    }
    const [row] = await tx
      .insert(requests)
      .values({
        type: input.type,
        source: opts.source,
        locale: input.locale,
        visitDate,
        visitTime,
        guests,
        name: input.name,
        phone: input.phone,
        email: input.email,
        comment: input.comment,
        details,
        calc,
        original: { visitDate, visitTime, guests },
        consentAt: opts.consent ? now : null,
        policyVersion: opts.consent ? PRIVACY_POLICY_VERSION : null,
        marketingOptIn: input.marketingOptIn,
        attribution: opts.source === 'site' ? (opts.attribution ?? null) : null,
        createdBy: opts.userId ?? null,
        updatedBy: opts.userId ?? null,
      })
      .returning()
    await tx.insert(requestHistory).values({
      requestId: row!.id,
      kind: 'created',
      userId: opts.userId ?? null,
      at: now,
    })
    // Контакт в лидах (8.2) — в той же транзакции: заявка без контакта не остаётся
    await linkRequestToLead(tx, row!)
    return row!.id
  })
  // Письмо и Telegram — после сохранения: сбой отправки заявку не теряет (5.4)
  if (opts.notify !== false) {
    await notifyNewRequest(id)
    // Гостю — «Заявка принята», если оставил почту (решение 28.11.2026). Внесённые вручную — без письма
    if (opts.source === 'site') await sendRequestLetter(id, 'accepted')
  }
  return id
}

// ---------- Статус и правка ----------

async function lockRequest(tx: Tx, id: number): Promise<RequestRow> {
  const [row] = await tx.select().from(requests).where(eq(requests.id, id)).for('update').limit(1)
  if (!row) throw createError({ statusCode: 404, message: 'Заявка не найдена' })
  return row
}

const patchFields = [
  'visitDate',
  'visitTime',
  'guests',
  'name',
  'phone',
  'email',
  'staffNote',
] as const

/**
 * Сохранить карточку одним действием: поля и статус. В историю — до двух строк:
 * что изменили («Время 18:30 → 18:00») и смену статуса. Заметку персонала пишем без текста:
 * она длинная и своя. Ничего не поменялось — ничего не пишем. Возвращает, было ли что сохранить.
 * Подтвердили, отменили или поменяли дату, время, гостей — письмо гостю, если у него есть почта
 * и сотрудник отметил «Сообщить гостю» (notifyGuest: true; по умолчанию нет — подтверждают лично).
 */
export async function saveRequest(id: number, input: RequestSave, userId: number) {
  const saved = await useDb().transaction(async (tx) => {
    const row = await lockRequest(tx, id)
    const changes: RequestChange[] = []
    const set: Partial<typeof requests.$inferInsert> = {}
    for (const field of patchFields) {
      if (!(field in input)) continue
      const to = input[field] ?? null
      const from = row[field] ?? null
      if (to === from) continue
      ;(set as Record<string, unknown>)[field] = to
      changes.push(field === 'staffNote' ? { field, from: null, to: null } : { field, from, to })
    }
    const statusChanged = !!input.status && input.status !== row.status
    if (statusChanged) set.status = input.status
    if (!changes.length && !statusChanged) return null

    await tx
      .update(requests)
      .set({ ...set, updatedBy: userId })
      .where(eq(requests.id, id))
    const note = input.note ?? null
    if (changes.length) {
      await tx
        .insert(requestHistory)
        .values({ requestId: id, kind: 'changed', changes, note, userId })
    }
    if (statusChanged) {
      await tx.insert(requestHistory).values({
        requestId: id,
        kind: 'status',
        changes: [{ field: 'status', from: row.status, to: input.status! }],
        // Пояснение — к изменению полей, если оно было, иначе к статусу
        note: changes.length ? null : note,
        userId,
      })
    }
    return { changes, statusTo: statusChanged ? input.status! : null }
  })
  if (!saved) return false
  const letter = requestLetterOnSave(
    saved.statusTo,
    saved.changes.map((c) => c.field),
  )
  if (letter && input.notifyGuest === true) {
    await sendRequestLetter(id, letter, { changes: saved.changes, userId })
  }
  return true
}

export async function setRequestStatus(
  id: number,
  status: RequestStatus,
  userId: number,
  note?: string | null,
) {
  // Служебные вызовы (наполнение базы) — без писем гостю
  return await saveRequest(id, { status, note: note ?? null }, userId)
}

export async function updateRequest(
  id: number,
  patch: RequestPatch,
  userId: number,
  note?: string | null,
) {
  return await saveRequest(id, { ...patch, note: note ?? null }, userId)
}

// ---------- Для админки ----------

/** Какие виды заявок сотрудник видит (или правит) — по правам разделов */
export function requestTypesFor(user: UserRow, needed: 'view' | 'edit' = 'view'): RequestType[] {
  return requestTypes.filter((t) =>
    allows(accessTo(user.role, user.permissions, requestSection[t]), needed),
  )
}

/** Проверка прав на заявку этого вида. Без прав — 403 */
export function requireRequestAccess(user: UserRow, type: RequestType, needed: 'view' | 'edit') {
  if (!requestTypesFor(user, needed).includes(type)) {
    throw createError({ statusCode: 403, message: 'Нет доступа к заявкам этого вида' })
  }
}

/**
 * «День рождения · 8 блюд · ≈ 956 €» — подробности одной строкой.
 * withComment — у брони стола своих подробностей нет, в списке вместо них показываем пожелание гостя.
 * В письме и Telegram комментарий идёт отдельной строкой, там его не дублируем.
 */
export function requestSummary(row: RequestRow, withComment = true): string {
  const parts: string[] = []
  const d = row.details
  const calc = row.calc
  const dishes = () => {
    if (!calc?.lines.length) return
    parts.push(`${calc.lines.length} ${plural(calc.lines.length, dishWords)}`)
    parts.push(`≈ ${formatPrice(calc.totalCents)}`)
  }
  switch (d.type) {
    case 'table':
      if (d.occasion && d.occasion !== 'dinner') parts.push(tableOccasionNames[d.occasion])
      break
    case 'banquet':
      if (d.occasion) parts.push(banquetOccasionNames[d.occasion])
      dishes()
      break
    case 'group': {
      if (d.agency) parts.push(d.agency)
      const menu = calc?.lines.find((l) => l.ref.kind === 'groupMenu')
      if (menu) {
        parts.push(`${ruFirst(menu.category)} «${ruFirst(menu.names)}» × ${menu.qty}`)
        parts.push(`≈ ${formatPrice(calc!.totalCents)}`)
      } else if (d.menuId === null) parts.push('обед не выбран')
      else dishes() // заявки до 12.11.2026 — по блюдам каталога
      break
    }
    case 'lunch':
      for (const l of calc?.lines ?? []) parts.push(`${ruFirst(l.names)} × ${l.qty}`)
      parts.push(lunchModeNames[d.mode].toLowerCase())
      break
    case 'tour':
      parts.push(tourInterest(d))
      break
    case 'event':
      parts.push(ruFirst(d.title))
      break
  }
  // У брони стола подробностей нет — показываем пожелание гостя
  if (withComment && !parts.length && row.comment) parts.push(`«${row.comment}»`)
  return parts.join(' · ')
}

function toRow(row: RequestRow): AdminRequestRow {
  return {
    id: row.id,
    type: row.type,
    status: row.status,
    source: row.source,
    createdAt: row.createdAt.toISOString(),
    visitDate: row.visitDate,
    visitTime: row.visitTime,
    guests: row.guests,
    name: row.name,
    phone: row.phone,
    email: row.email,
    topic: row.details.type === 'tour' ? row.details.topic : null,
    summary: requestSummary(row),
    totalCents: row.calc?.totalCents ?? null,
  }
}

/** Заявки видов, к которым у сотрудника есть доступ, — сначала новые */
export async function loadRequestList(user: UserRow): Promise<AdminRequestRow[]> {
  const types = requestTypesFor(user)
  if (!types.length) return []
  const rows = await useDb()
    .select()
    .from(requests)
    .where(inArray(requests.type, types))
    .orderBy(desc(requests.createdAt))
  return rows.map(toRow)
}

/** Сколько новых заявок ждёт ответа — для счётчика в меню; только видов, доступных сотруднику */
export async function countNewRequests(user: UserRow): Promise<number> {
  const types = requestTypesFor(user)
  if (!types.length) return 0
  const [row] = await useDb()
    .select({ n: sql<number>`count(*)::int` })
    .from(requests)
    .where(and(inArray(requests.type, types), eq(requests.status, 'new')))
  return row?.n ?? 0
}

/** Карточка заявки с историей и ценами каталога сейчас — чтобы видеть, что подорожало */
export async function loadRequest(id: number, user: UserRow): Promise<AdminRequest> {
  const [row] = await useDb().select().from(requests).where(eq(requests.id, id)).limit(1)
  if (!row) throw createError({ statusCode: 404, message: 'Заявка не найдена' })
  requireRequestAccess(user, row.type, 'view')

  const history = await useDb()
    .select({ item: requestHistory, userName: users.name })
    .from(requestHistory)
    .leftJoin(users, eq(users.id, requestHistory.userId))
    .where(eq(requestHistory.requestId, id))
    .orderBy(desc(requestHistory.at), desc(requestHistory.id))

  const names = new Map<number, string>()
  const userIds = [row.createdBy].filter((v): v is number => !!v)
  if (userIds.length) {
    for (const u of await useDb()
      .select({ id: users.id, name: users.name })
      .from(users)
      .where(inArray(users.id, userIds)))
      names.set(u.id, u.name)
  }

  let calc: AdminRequest['calc'] = null
  if (row.calc) {
    const dishIds = row.calc.lines.flatMap((l) => (l.ref.kind === 'catalog' ? [l.ref.dishId] : []))
    const now = new Map(
      dishIds.length
        ? (
            await useDb()
              .select({ id: catalogDishes.id, priceCents: catalogDishes.priceCents })
              .from(catalogDishes)
              .where(inArray(catalogDishes.id, dishIds))
          ).map((d) => [d.id, d.priceCents])
        : [],
    )
    const menuIds = row.calc.lines.flatMap((l) =>
      l.ref.kind === 'groupMenu' ? [l.ref.menuId] : [],
    )
    const menuNow = new Map(
      menuIds.length
        ? (
            await useDb()
              .select({ id: groupMenus.id, priceCents: groupMenus.priceCents })
              .from(groupMenus)
              .where(inArray(groupMenus.id, menuIds))
          ).map((m) => [m.id, m.priceCents])
        : [],
    )
    calc = {
      ...row.calc,
      lines: row.calc.lines.map((l) => ({
        ...l,
        // У обеда из меню дня цена своя на каждый день — сравнивать не с чем
        nowCents:
          l.ref.kind === 'catalog'
            ? (now.get(l.ref.dishId) ?? null)
            : l.ref.kind === 'groupMenu'
              ? (menuNow.get(l.ref.menuId) ?? null)
              : l.priceCents,
      })),
    }
  }

  return {
    ...toRow(row),
    locale: row.locale,
    comment: row.comment,
    staffNote: row.staffNote,
    details: row.details,
    calc,
    original: row.original,
    consentAt: row.consentAt?.toISOString() ?? null,
    policyVersion: row.policyVersion,
    marketingOptIn: row.marketingOptIn,
    createdByName: row.createdBy ? (names.get(row.createdBy) ?? null) : null,
    lead: await leadForRequest(row.leadId),
    updatedAt: row.updatedAt.toISOString(),
    history: history.map(({ item, userName }) => ({
      id: item.id,
      kind: item.kind,
      changes: item.changes,
      note: item.note,
      at: item.at.toISOString(),
      userName,
    })),
  }
}
