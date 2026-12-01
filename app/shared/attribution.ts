// Откуда пришёл гость (8.10, 01.12.2026): метки UTM, сайт, с которого пришли (только домен), и
// страница входа. Браузер запоминает это при первом заходе в памяти вкладки (без cookies и
// localStorage — согласие не нужно) и отправляет с заявкой и заказом; сервер сохраняет как есть,
// сводка в админке сводит к каналу — channelOf().
import { z } from 'zod'

export interface Attribution {
  utmSource?: string
  utmMedium?: string
  utmCampaign?: string
  /** Домен сайта, с которого пришли: «www.google.com» */
  referrer?: string
  /** Страница входа без параметров: «/ru/menu» */
  landing?: string
}

const field = (max: number) =>
  z
    .string()
    .trim()
    .transform((v) => v.slice(0, max))
    .optional()

/** С сайта приходит что угодно: длинное обрезаем, лишнее отбрасываем */
export const attributionSchema = z.object({
  utmSource: field(100),
  utmMedium: field(100),
  utmCampaign: field(100),
  referrer: field(200),
  landing: field(300),
})

/** Испорченное или пустое — не повод отказать в заявке: просто без источника */
export function parseAttribution(value: unknown): Attribution | null {
  if (value == null || typeof value !== 'object') return null
  const parsed = attributionSchema.safeParse(value)
  if (!parsed.success) return null
  return Object.fromEntries(Object.entries(parsed.data).filter(([, v]) => v)) as Attribution
}

/** Служебные страницы: в адресе ключи и номера заказов — страницей входа не сохраняем */
const servicePath = /^\/(?:(?:et|en|ru)\/)?(?:download|order-done|subscribe)(?:\/|$)/

/**
 * Источник из адреса первой страницы и document.referrer. ownHost — свой домен:
 * переход внутри сайта (или перезагрузка) — не источник.
 */
export function readAttribution(href: string, referrer: string, ownHost: string): Attribution {
  const url = new URL(href)
  const q = url.searchParams
  const a: Attribution = {}
  const utm = (key: string) => q.get(key)?.trim().toLowerCase().slice(0, 100) || undefined
  a.utmSource = utm('utm_source')
  a.utmMedium = utm('utm_medium')
  a.utmCampaign = utm('utm_campaign')
  if (referrer) {
    try {
      const host = new URL(referrer).hostname.toLowerCase()
      if (host && host !== ownHost.toLowerCase()) a.referrer = host
    } catch {
      // не адрес — нет источника
    }
  }
  if (!servicePath.test(url.pathname)) a.landing = url.pathname.slice(0, 300)
  return Object.fromEntries(Object.entries(a).filter(([, v]) => v)) as Attribution
}

/** Известные источники: домен или значение utm_source → как назвать в сводке */
const known: [RegExp, string][] = [
  [/(^|\.)google\.[a-z.]+$|^google$/, 'Google'],
  [/(^|\.)bing\.com$|^bing$/, 'Bing'],
  [/(^|\.)yandex\.[a-z.]+$|^yandex$|^ya\.ru$/, 'Яндекс'],
  [/(^|\.)duckduckgo\.com$|^duckduckgo$/, 'DuckDuckGo'],
  [/(^|\.)facebook\.com$|(^|\.)fb\.(com|me)$|^facebook$|^fb$/, 'Facebook'],
  [/(^|\.)instagram\.com$|^instagram$|^ig$/, 'Instagram'],
  [/(^|\.)tripadvisor\.[a-z.]+$|^tripadvisor$/, 'TripAdvisor'],
  [/(^|\.)foursquare\.com$|^foursquare$/, 'Foursquare'],
  [/(^|\.)sumupstore\.com$/, 'SumUp-магазин'],
]

function sourceName(value: string): string {
  const v = value.toLowerCase().replace(/^www\./, '')
  return known.find(([re]) => re.test(v))?.[1] ?? v
}

export const CHANNEL_MANUAL = 'Внесены вручную'
export const CHANNEL_DIRECT = 'Прямой заход'
export const CHANNEL_UNKNOWN = 'Нет данных'

/**
 * Канал для сводки: внесённые в админке — отдельно; метка UTM (с utm_medium через «·»:
 * «Google · maps»), иначе домен, иначе прямой заход. null — заявка старше 01.12.2026.
 */
export function channelOf(a: Attribution | null, source: 'site' | 'admin' = 'site'): string {
  if (source === 'admin') return CHANNEL_MANUAL
  if (!a) return CHANNEL_UNKNOWN
  if (a.utmSource) {
    const name = sourceName(a.utmSource)
    return a.utmMedium ? `${name} · ${a.utmMedium}` : name
  }
  if (a.referrer) return sourceName(a.referrer)
  return CHANNEL_DIRECT
}
