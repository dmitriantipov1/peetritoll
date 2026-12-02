// Google Analytics (8.9, 02.12.2026): что можно отправить в Google. Сам GA — plugins/analytics.client.ts.
// Общий файл, чтобы проверить тестами.

/** Выбор гостя в баннере: cookie на полгода. Нет cookie — баннер показываем */
export const CONSENT_COOKIE = 'pt_consent'
export const CONSENT_MAX_AGE = 60 * 60 * 24 * 182
export type Consent = 'all' | 'necessary'
export const isConsent = (v: unknown): v is Consent => v === 'all' || v === 'necessary'

/** Метки UTM — их GA нужны в адресе, чтобы понять источник; остальные параметры не отправляем */
const UTM = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content']

/** В адресе — ключ скачивания: /ru/download/<ключ> → /ru/download/:token */
const TOKEN_PATH = /^(\/(?:et|en|ru)\/download\/)[^/]+/

/**
 * Адрес страницы для GA: без ключей и номеров в параметрах (заказ, подписка, отписка),
 * только метки UTM; ключ скачивания в пути заменён.
 */
export function cleanPageLocation(href: string): string {
  const url = new URL(href)
  const kept = new URLSearchParams()
  for (const key of UTM) {
    const value = url.searchParams.get(key)
    if (value) kept.set(key, value)
  }
  const path = url.pathname.replace(TOKEN_PATH, '$1:token')
  const query = kept.toString()
  return `${url.origin}${path}${query ? `?${query}` : ''}`
}

/** Админку в GA не отправляем */
export const isTrackedPath = (path: string) => !/^\/admin(?:\/|$)/.test(path)

/** Ссылка «как добраться»: Google Карты, Apple Карты, Waze */
export function isDirectionsLink(href: string): boolean {
  try {
    const url = new URL(href)
    const host = url.hostname.replace(/^www\./, '')
    return (
      (/^google\.[a-z.]+$/.test(host) && url.pathname.startsWith('/maps')) ||
      host === 'maps.google.com' ||
      host === 'maps.app.goo.gl' ||
      (host === 'goo.gl' && url.pathname.startsWith('/maps')) ||
      host === 'maps.apple.com' ||
      host === 'waze.com' ||
      host === 'ul.waze.com'
    )
  } catch {
    return false
  }
}

/** Cookies GA, которые убираем, если гость передумал: _ga и _ga_<ID> */
export const isGaCookie = (name: string) => name === '_ga' || name.startsWith('_ga_')

/** Товар для событий магазина GA4 (view_item, add_to_cart, begin_checkout): цена в евро */
export function gaItem(i: {
  slug: string
  name: string
  label?: string
  priceCents: number
  qty?: number
}) {
  return {
    item_id: i.slug,
    item_name: i.name,
    ...(i.label ? { item_variant: i.label } : {}),
    price: i.priceCents / 100,
    quantity: i.qty ?? 1,
  }
}
