// Сводка в админке (8.10): строки заявок и заказов за выбранный год и прошлый — с учётом прав
// сотрудника, без имён и контактов. Счёт — shared/summary.ts. Доступно в серверном коде без импорта.
import { and, gte, inArray, isNotNull, lt, or, sql } from 'drizzle-orm'
import { accessTo } from '#shared/access'
import { todayInTallinn } from '#shared/dates'
import { buildSummary, type OrderFact, type RequestFact, type Summary } from '#shared/summary'
import { orderItems, orders, requests, type UserRow } from '../db/schema'

/** Начало года по Таллину с запасом в сутки: точную границу проверяет счёт */
const yearStart = (year: number) => new Date(Date.UTC(year, 0, 1) - 86400000)

export async function loadSummary(user: UserRow, year: number): Promise<Summary> {
  const db = useDb()
  const today = todayInTallinn()
  const types = requestTypesFor(user)
  const canOrders = accessTo(user.role, user.permissions, 'orders') !== 'none'
  const from = yearStart(year - 1)
  const to = yearStart(year + 1)

  let requestFacts: RequestFact[] = []
  if (types.length) {
    const rows = await db
      .select({
        type: requests.type,
        status: requests.status,
        source: requests.source,
        createdAt: requests.createdAt,
        visitDate: requests.visitDate,
        guests: requests.guests,
        attribution: requests.attribution,
      })
      .from(requests)
      .where(
        and(
          inArray(requests.type, types),
          or(
            and(gte(requests.createdAt, from), lt(requests.createdAt, to)),
            and(
              gte(requests.visitDate, `${year}-01-01`),
              lt(requests.visitDate, `${year + 1}-01-01`),
            ),
          ),
        ),
      )
    requestFacts = rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }))
  }

  let orderFacts: OrderFact[] | null = null
  if (canOrders) {
    const rows = await db
      .select({
        id: orders.id,
        status: orders.status,
        paidAt: orders.paidAt,
        totalCents: orders.totalCents,
        attribution: orders.attribution,
      })
      .from(orders)
      .where(and(isNotNull(orders.paidAt), gte(orders.paidAt, from), lt(orders.paidAt, to)))
    const items = rows.length
      ? await db
          .select({
            orderId: orderItems.orderId,
            name: orderItems.name,
            label: orderItems.label,
            kind: orderItems.kind,
            qty: orderItems.qty,
            priceCents: orderItems.priceCents,
          })
          .from(orderItems)
          .where(
            inArray(
              orderItems.orderId,
              rows.map((r) => r.id),
            ),
          )
      : []
    orderFacts = rows.map(({ id, paidAt, ...o }) => ({
      ...o,
      paidAt: paidAt!.toISOString(),
      items: items.filter((i) => i.orderId === id),
    }))
  }

  // Годы с данными — с первой заявки или заказа до текущего
  const current = Number(today.slice(0, 4))
  const [firstReq] = types.length
    ? await db
        .select({ at: sql<Date | null>`min(${requests.createdAt})` })
        .from(requests)
        .where(inArray(requests.type, types))
    : [{ at: null }]
  const [firstOrder] = canOrders
    ? await db.select({ at: sql<Date | null>`min(${orders.paidAt})` }).from(orders)
    : [{ at: null }]
  const firstYears = [firstReq?.at, firstOrder?.at]
    .filter((d): d is Date => !!d)
    .map((d) => Number(todayInTallinn(new Date(d)).slice(0, 4)))
  const first = Math.min(current, ...firstYears)
  const years = Array.from({ length: current - first + 1 }, (_, i) => current - i)

  return buildSummary({
    year,
    years,
    today,
    requestTypes: types.length ? types : null,
    requests: requestFacts,
    orders: orderFacts,
  })
}
