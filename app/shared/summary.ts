// Сводка в админке (8.10, 01.12.2026): заявки, визиты и магазин за год со сравнением с прошлым.
// Здесь — только счёт по уже выбранным строкам (сервер берёт их из базы с учётом прав),
// чтобы его можно было проверить тестами. Даты — по Таллину.
import { channelOf, type Attribution } from './attribution'
import { todayInTallinn, weekday } from './dates'
import type { OrderStatus } from './orders'
import { requestTypes, type RequestSource, type RequestStatus, type RequestType } from './requests'
import type { VariantKind } from './shop'

/** Заявка — только то, что нужно для счёта: без имён и контактов */
export interface RequestFact {
  type: RequestType
  status: RequestStatus
  source: RequestSource
  createdAt: string
  visitDate: string | null
  guests: number | null
  attribution: Attribution | null
}

export interface OrderFact {
  status: OrderStatus
  paidAt: string | null
  totalCents: number
  attribution: Attribution | null
  items: { name: string; label: string; kind: VariantKind; qty: number; priceCents: number }[]
}

/** Месяц: значение этого года и того же месяца прошлого */
export interface MonthPoint {
  month: number
  value: number
  prev: number
}

export interface RequestTypeRow {
  type: RequestType
  total: number
  confirmed: number
  cancelled: number
  /** Новые и в работе */
  open: number
  site: number
  admin: number
  guests: number
}

export interface ChannelRow {
  channel: string
  requests: number
  confirmed: number
  orders: number
  revenueCents: number
}

export interface Summary {
  year: number
  /** Годы, за которые есть данные, — для выбора */
  years: number[]
  /** До какого дня года сравниваем с прошлым: «12-01» у текущего, «12-31» у прошедших */
  cutoff: string
  requests: null | {
    types: RequestType[]
    count: number
    prevCount: number
    confirmed: number
    prevConfirmed: number
    guests: number
    prevGuests: number
    /** По месяцу отправки: все виды вместе и каждый вид */
    byMonth: Record<RequestType | 'all', MonthPoint[]>
    byType: RequestTypeRow[]
    /** По дате визита в этом году, без отменённых */
    visitsByMonth: { month: number; requests: number; guests: number }[]
    /** Визиты по дням недели: пн … вс */
    weekdays: number[]
    /** За сколько дней до визита отправили — медиана по видам */
    leadDays: { type: RequestType; median: number | null; n: number }[]
  }
  shop: null | {
    orders: number
    prevOrders: number
    revenueCents: number
    prevRevenueCents: number
    avgCents: number
    cancelledAfterPaid: number
    digitalCents: number
    physicalCents: number
    /** Выручка по месяцу оплаты */
    byMonth: MonthPoint[]
    top: { name: string; qty: number; revenueCents: number }[]
  }
  channels: ChannelRow[]
}

const months = () => Array.from({ length: 12 }, (_, i) => i + 1)
const emptyMonths = (): MonthPoint[] => months().map((month) => ({ month, value: 0, prev: 0 }))

/** Дата по Таллину из ISO-момента */
export const tallinnDate = (iso: string) => todayInTallinn(new Date(iso))

/** Разница в днях между датами «ГГГГ-ММ-ДД» */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000)
}

export function median(values: number[]): number | null {
  if (!values.length) return null
  const sorted = [...values].sort((a, b) => a - b)
  const mid = sorted.length >> 1
  return sorted.length % 2 ? sorted[mid]! : Math.round((sorted[mid - 1]! + sorted[mid]!) / 2)
}

export interface SummaryInput {
  year: number
  years: number[]
  /** Сегодня по Таллину — от него отрезок для сравнения у текущего года */
  today: string
  /** null — нет доступа ни к одному виду заявок */
  requestTypes: readonly RequestType[] | null
  requests: RequestFact[]
  /** null — нет доступа к заказам */
  orders: OrderFact[] | null
}

export function buildSummary(input: SummaryInput): Summary {
  const { year, today } = input
  const cutoff = Number(today.slice(0, 4)) === year ? today.slice(5) : '12-31'
  const prevYear = year - 1
  /** Дата в отрезке сравнения: тот же год до cutoff включительно */
  const inSpan = (date: string, y: number) =>
    Number(date.slice(0, 4)) === y && date.slice(5) <= cutoff
  const monthOf = (date: string) => Number(date.slice(5, 7))
  const yearOf = (date: string) => Number(date.slice(0, 4))

  const channels = new Map<string, ChannelRow>()
  const channel = (name: string) => {
    let row = channels.get(name)
    if (!row) {
      row = { channel: name, requests: 0, confirmed: 0, orders: 0, revenueCents: 0 }
      channels.set(name, row)
    }
    return row
  }

  let requestsPart: Summary['requests'] = null
  if (input.requestTypes) {
    const types = requestTypes.filter((t) => input.requestTypes!.includes(t))
    const byMonth = Object.fromEntries([...types, 'all'].map((k) => [k, emptyMonths()])) as Record<
      RequestType | 'all',
      MonthPoint[]
    >
    const byType = new Map<RequestType, RequestTypeRow>(
      types.map((type) => [
        type,
        { type, total: 0, confirmed: 0, cancelled: 0, open: 0, site: 0, admin: 0, guests: 0 },
      ]),
    )
    const visitsByMonth = months().map((month) => ({ month, requests: 0, guests: 0 }))
    const weekdays = [0, 0, 0, 0, 0, 0, 0]
    const leads = new Map<RequestType, number[]>(types.map((t) => [t, []]))
    let count = 0
    let prevCount = 0
    let confirmed = 0
    let prevConfirmed = 0
    let guests = 0
    let prevGuests = 0

    for (const r of input.requests) {
      if (!byType.has(r.type)) continue
      const created = tallinnDate(r.createdAt)
      const live = r.status !== 'cancelled'

      if (yearOf(created) === year) {
        const m = monthOf(created) - 1
        byMonth.all[m]!.value++
        byMonth[r.type][m]!.value++
        const row = byType.get(r.type)!
        row.total++
        if (r.status === 'confirmed') row.confirmed++
        else if (r.status === 'cancelled') row.cancelled++
        else row.open++
        row[r.source]++
        if (live) row.guests += r.guests ?? 0

        const ch = channel(channelOf(r.attribution, r.source))
        ch.requests++
        if (r.status === 'confirmed') ch.confirmed++

        if (live && r.visitDate) {
          const days = daysBetween(created, r.visitDate)
          if (days >= 0) leads.get(r.type)!.push(days)
        }
      } else if (yearOf(created) === prevYear) {
        const m = monthOf(created) - 1
        byMonth.all[m]!.prev++
        byMonth[r.type][m]!.prev++
      }

      if (inSpan(created, year)) {
        count++
        if (r.status === 'confirmed') confirmed++
        if (live) guests += r.guests ?? 0
      } else if (inSpan(created, prevYear)) {
        prevCount++
        if (r.status === 'confirmed') prevConfirmed++
        if (live) prevGuests += r.guests ?? 0
      }

      if (live && r.visitDate && yearOf(r.visitDate) === year) {
        const v = visitsByMonth[monthOf(r.visitDate) - 1]!
        v.requests++
        v.guests += r.guests ?? 0
        weekdays[weekday(r.visitDate) - 1]!++
      }
    }

    requestsPart = {
      types,
      count,
      prevCount,
      confirmed,
      prevConfirmed,
      guests,
      prevGuests,
      byMonth,
      byType: [...byType.values()],
      visitsByMonth,
      weekdays,
      leadDays: types.map((type) => {
        const list = leads.get(type)!
        return { type, median: median(list), n: list.length }
      }),
    }
  }

  let shopPart: Summary['shop'] = null
  if (input.orders) {
    const byMonth = emptyMonths()
    const top = new Map<string, { name: string; qty: number; revenueCents: number }>()
    let orders = 0
    let prevOrders = 0
    let revenueCents = 0
    let prevRevenueCents = 0
    let cancelledAfterPaid = 0
    let digitalCents = 0
    let physicalCents = 0
    let yearOrders = 0
    let yearRevenue = 0

    for (const o of input.orders) {
      if (!o.paidAt) continue
      const paid = tallinnDate(o.paidAt)
      if (o.status === 'cancelled') {
        if (yearOf(paid) === year) cancelledAfterPaid++
        continue
      }
      if (yearOf(paid) === year) {
        byMonth[monthOf(paid) - 1]!.value += o.totalCents
        yearOrders++
        yearRevenue += o.totalCents
        const ch = channel(channelOf(o.attribution))
        ch.orders++
        ch.revenueCents += o.totalCents
        for (const i of o.items) {
          const sum = i.qty * i.priceCents
          if (i.kind === 'digital') digitalCents += sum
          else physicalCents += sum
          const name = i.label ? `${i.name} — ${i.label}` : i.name
          const t = top.get(name) ?? { name, qty: 0, revenueCents: 0 }
          t.qty += i.qty
          t.revenueCents += sum
          top.set(name, t)
        }
      } else if (yearOf(paid) === prevYear) {
        byMonth[monthOf(paid) - 1]!.prev += o.totalCents
      }
      if (inSpan(paid, year)) {
        orders++
        revenueCents += o.totalCents
      } else if (inSpan(paid, prevYear)) {
        prevOrders++
        prevRevenueCents += o.totalCents
      }
    }

    shopPart = {
      orders,
      prevOrders,
      revenueCents,
      prevRevenueCents,
      avgCents: yearOrders ? Math.round(yearRevenue / yearOrders) : 0,
      cancelledAfterPaid,
      digitalCents,
      physicalCents,
      byMonth,
      top: [...top.values()]
        .sort((a, b) => b.revenueCents - a.revenueCents || b.qty - a.qty)
        .slice(0, 10),
    }
  }

  return {
    year,
    years: input.years,
    cutoff,
    requests: requestsPart,
    shop: shopPart,
    channels: [...channels.values()].sort(
      (a, b) => b.requests + b.orders - (a.requests + a.orders) || b.revenueCents - a.revenueCents,
    ),
  }
}
