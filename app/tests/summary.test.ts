// Сводка в админке и источник заявки (8.10)
import { describe, expect, it } from 'vitest'
import { channelOf, parseAttribution, readAttribution } from '../shared/attribution'
import { buildSummary, median, type OrderFact, type RequestFact } from '../shared/summary'

describe('откуда пришёл гость', () => {
  it('метки UTM, чужой домен и страница входа без параметров', () => {
    expect(
      readAttribution(
        'https://peetritoll.ee/ru/menu?utm_source=Facebook&utm_medium=post&x=1',
        'https://l.facebook.com/',
        'peetritoll.ee',
      ),
    ).toEqual({
      utmSource: 'facebook',
      utmMedium: 'post',
      referrer: 'l.facebook.com',
      landing: '/ru/menu',
    })
  })

  it('свой домен — не источник; служебная страница — не страница входа', () => {
    expect(
      readAttribution(
        'https://peetritoll.ee/ru/download/abc123',
        'https://peetritoll.ee/ru',
        'peetritoll.ee',
      ),
    ).toEqual({})
  })

  it('с сайта — что угодно: лишнее отбрасываем, испорченное — без источника', () => {
    expect(parseAttribution({ utmSource: 'google', evil: 'x', landing: '' })).toEqual({
      utmSource: 'google',
    })
    expect(parseAttribution({ utmSource: 42 })).toBeNull()
    expect(parseAttribution('google')).toBeNull()
  })

  it('канал: UTM, иначе домен, иначе прямой заход; вручную и старые — отдельно', () => {
    expect(channelOf({ utmSource: 'google', utmMedium: 'maps' })).toBe('Google · maps')
    expect(channelOf({ referrer: 'www.google.ee' })).toBe('Google')
    expect(channelOf({ referrer: 'm.facebook.com' })).toBe('Facebook')
    expect(channelOf({ referrer: 'visitestonia.com' })).toBe('visitestonia.com')
    expect(channelOf({ landing: '/ru' })).toBe('Прямой заход')
    expect(channelOf(null)).toBe('Нет данных')
    expect(channelOf(null, 'admin')).toBe('Внесены вручную')
  })
})

describe('сводка', () => {
  const req = (over: Partial<RequestFact>): RequestFact => ({
    type: 'table',
    status: 'new',
    source: 'site',
    createdAt: '2026-03-10T10:00:00Z',
    visitDate: '2026-03-20',
    guests: 2,
    attribution: null,
    ...over,
  })
  const order = (over: Partial<OrderFact>): OrderFact => ({
    status: 'paid',
    paidAt: '2026-05-05T10:00:00Z',
    totalCents: 2000,
    attribution: null,
    items: [{ name: 'Книга', label: '', kind: 'physical', qty: 1, priceCents: 2000 }],
    ...over,
  })

  it('медиана', () => {
    expect(median([])).toBeNull()
    expect(median([5, 1, 3])).toBe(3)
    expect(median([1, 2, 3, 4])).toBe(3)
  })

  it('текущий год сравниваем с тем же отрезком прошлого', () => {
    const s = buildSummary({
      year: 2026,
      years: [2026, 2025],
      today: '2026-06-30',
      requestTypes: ['table'],
      requests: [
        req({}),
        req({ createdAt: '2025-03-01T10:00:00Z', visitDate: '2025-03-05' }),
        // прошлый год, но позже сегодняшнего числа — в сравнение не входит, в график — да
        req({ createdAt: '2025-09-01T10:00:00Z', visitDate: '2025-09-05' }),
      ],
      orders: null,
    })
    expect(s.cutoff).toBe('06-30')
    expect(s.requests!.count).toBe(1)
    expect(s.requests!.prevCount).toBe(1)
    expect(s.requests!.byMonth.all[8]!.prev).toBe(1)
    expect(s.shop).toBeNull()
  })

  it('месяц — по Таллину: 31 декабря 23:30 UTC — уже январь', () => {
    const s = buildSummary({
      year: 2026,
      years: [2026],
      today: '2026-12-01',
      requestTypes: ['table'],
      requests: [req({ createdAt: '2025-12-31T23:30:00Z', visitDate: null })],
      orders: null,
    })
    expect(s.requests!.byMonth.all[0]!.value).toBe(1)
  })

  it('виды и статусы; отменённые не считаем в гостях и визитах; ручные — отдельно', () => {
    const s = buildSummary({
      year: 2026,
      years: [2026],
      today: '2026-12-01',
      requestTypes: ['table', 'banquet'],
      requests: [
        req({ status: 'confirmed', guests: 4 }),
        req({ status: 'cancelled', guests: 10 }),
        req({ source: 'admin', guests: 3, visitDate: '2026-03-21' }),
        req({ type: 'banquet', status: 'confirmed', guests: 30, visitDate: '2026-07-04' }),
        // вид без доступа — не видно
        req({ type: 'tour' }),
      ],
      orders: null,
    })
    const table = s.requests!.byType.find((r) => r.type === 'table')!
    expect(table).toMatchObject({
      total: 3,
      confirmed: 1,
      cancelled: 1,
      open: 1,
      site: 2,
      admin: 1,
    })
    expect(table.guests).toBe(7)
    expect(s.requests!.byType.map((r) => r.type)).toEqual(['table', 'banquet'])
    expect(s.requests!.visitsByMonth[2]).toEqual({ month: 3, requests: 2, guests: 7 })
    // 20.03.2026 — пятница, 21.03 — суббота
    expect(s.requests!.weekdays).toEqual([0, 0, 0, 0, 1, 2, 0])
    expect(s.requests!.leadDays[0]).toEqual({ type: 'table', median: 11, n: 2 }) // 10 и 11 дней
    expect(s.channels.map((c) => c.channel)).toEqual(['Нет данных', 'Внесены вручную'])
  })

  it('магазин: выручка по дате оплаты, отменённые после оплаты — отдельно', () => {
    const s = buildSummary({
      year: 2026,
      years: [2026],
      today: '2026-12-01',
      requestTypes: null,
      requests: [],
      orders: [
        order({ attribution: { referrer: 'www.google.com' } }),
        order({
          totalCents: 1500,
          items: [{ name: 'Байки', label: 'PDF', kind: 'digital', qty: 1, priceCents: 1500 }],
        }),
        order({ status: 'cancelled' }),
        order({ paidAt: '2025-05-01T10:00:00Z' }),
      ],
    })
    expect(s.requests).toBeNull()
    expect(s.shop).toMatchObject({
      orders: 2,
      prevOrders: 1,
      revenueCents: 3500,
      prevRevenueCents: 2000,
      avgCents: 1750,
      cancelledAfterPaid: 1,
      digitalCents: 1500,
      physicalCents: 2000,
    })
    expect(s.shop!.byMonth[4]).toEqual({ month: 5, value: 3500, prev: 2000 })
    expect(s.shop!.top[0]).toEqual({ name: 'Книга', qty: 1, revenueCents: 2000 })
    expect(s.shop!.top[1]!.name).toBe('Байки — PDF')
    expect(s.channels.find((c) => c.channel === 'Google')).toMatchObject({
      orders: 1,
      revenueCents: 2000,
    })
  })
})
