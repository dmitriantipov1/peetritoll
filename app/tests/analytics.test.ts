// Google Analytics (8.9): что уходит в Google
import { describe, expect, it } from 'vitest'
import {
  cleanPageLocation,
  gaItem,
  isConsent,
  isDirectionsLink,
  isGaCookie,
  isTrackedPath,
} from '../shared/analytics'

describe('адрес страницы для GA', () => {
  it('оставляем только метки UTM', () => {
    expect(
      cleanPageLocation('https://peetritoll.ee/ru/menu?utm_source=google&utm_medium=maps&x=1'),
    ).toBe('https://peetritoll.ee/ru/menu?utm_source=google&utm_medium=maps')
  })

  it('номер заказа и ключ подписки не уходят', () => {
    expect(cleanPageLocation('https://peetritoll.ee/ru/order-done?id=3f2a-uuid')).toBe(
      'https://peetritoll.ee/ru/order-done',
    )
    expect(cleanPageLocation('https://peetritoll.ee/et/subscribe?token=secret')).toBe(
      'https://peetritoll.ee/et/subscribe',
    )
  })

  it('ключ скачивания в пути заменён', () => {
    expect(cleanPageLocation('https://peetritoll.ee/en/download/abc123def')).toBe(
      'https://peetritoll.ee/en/download/:token',
    )
  })

  it('админку не отправляем', () => {
    expect(isTrackedPath('/admin')).toBe(false)
    expect(isTrackedPath('/admin/summary')).toBe(false)
    expect(isTrackedPath('/ru/administration')).toBe(true)
    expect(isTrackedPath('/ru/menu')).toBe(true)
  })
})

describe('согласие и cookies', () => {
  it('выбор в баннере', () => {
    expect(isConsent('all')).toBe(true)
    expect(isConsent('necessary')).toBe(true)
    expect(isConsent('yes')).toBe(false)
    expect(isConsent(null)).toBe(false)
  })

  it('cookies GA, которые убираем при отказе', () => {
    expect(isGaCookie('_ga')).toBe(true)
    expect(isGaCookie('_ga_3HY2T69DN7')).toBe(true)
    expect(isGaCookie('pt_consent')).toBe(false)
    expect(isGaCookie('i18n_lang')).toBe(false)
  })
})

describe('события', () => {
  it('ссылки «как добраться»', () => {
    expect(isDirectionsLink('https://www.google.com/maps/place/Peetri+Toll')).toBe(true)
    expect(isDirectionsLink('https://maps.app.goo.gl/abc')).toBe(true)
    expect(isDirectionsLink('https://waze.com/ul?ll=59.35,24.05')).toBe(true)
    expect(isDirectionsLink('https://www.google.com/search?q=maps')).toBe(false)
    expect(isDirectionsLink('tel:+37253423425')).toBe(false)
  })

  it('товар для магазина GA4 — цена в евро', () => {
    expect(
      gaItem({ slug: 'bajki', name: 'Байки', label: 'PDF', priceCents: 1500, qty: 2 }),
    ).toEqual({ item_id: 'bajki', item_name: 'Байки', item_variant: 'PDF', price: 15, quantity: 2 })
    expect(gaItem({ slug: 'magnit', name: 'Магнит', label: '', priceCents: 400 })).toEqual({
      item_id: 'magnit',
      item_name: 'Магнит',
      price: 4,
      quantity: 1,
    })
  })
})
