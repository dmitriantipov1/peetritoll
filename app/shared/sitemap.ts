// Карта сайта (8.8, слой 2): какие разделы в неё входят и как она пишется в XML.
// Что сейчас показано гостю, решает сервер (server/utils/sitemap.ts), здесь — только правила.
import type { ContentLocale } from './locales'
import type { SectionKey } from './site-settings'

/**
 * Разделы сайта: адрес после языка и раздел настроек, который его показывает (null — всегда).
 * Корзины, оформления, «Заказ оплачен», подписки и скачивания нет — они не для поиска;
 * из страниц авторов — только Галина Малютина (01.12.2026), остальные пока заглушки.
 */
export const sitemapSections: { path: string; section: SectionKey | null }[] = [
  { path: '', section: null },
  { path: '/restaurant', section: 'restaurant' },
  { path: '/menu', section: 'menu' },
  { path: '/lunch', section: 'lunch' },
  { path: '/banquet', section: 'banquet' },
  { path: '/group', section: 'group' },
  { path: '/museum', section: 'museum' },
  { path: '/authors/maljutina', section: 'museum' },
  { path: '/services', section: 'services' },
  { path: '/excursions', section: 'services' },
  { path: '/audioguide', section: 'services' },
  { path: '/about', section: null },
  { path: '/news', section: 'news' },
  { path: '/events', section: 'events' },
  { path: '/contacts', section: null },
  { path: '/shop', section: 'shop' },
]

/** Одна страница на всех своих языках: адрес без сайта, «/ru/news/sezonnoe-menyu» */
export interface SitemapEntry {
  paths: Partial<Record<ContentLocale, string>>
  /** Когда правили: ISO-дата */
  lastmod?: string
  /** Для кого язык не нашёлся; по умолчанию эстонская версия */
  xDefault?: string
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/**
 * XML карты сайта: каждый язык — свой <url>, в нём ссылки на все языковые версии (hreflang)
 * и x-default — эстонская, у главной — корень «/» (он выбирает язык), как в <head> страниц.
 * Адрес с кириллицей кодируется.
 */
export function sitemapXml(entries: SitemapEntry[], base: string): string {
  const abs = (path: string) => esc(encodeURI(`${base}${path}`))
  const urls = entries.flatMap((e) => {
    const versions = Object.entries(e.paths) as [ContentLocale, string][]
    if (!versions.length) return []
    // Один язык — сравнивать не с чем, ссылок на версии нет
    const alternates = versions.length > 1 ? versions : []
    const xDefault = alternates.length ? (e.xDefault ?? e.paths.et) : undefined
    const links = [...alternates, ...(xDefault ? [['x-default', xDefault]] : [])].map(
      ([l, p]) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${abs(p!)}"/>`,
    )
    return versions.map(([, p]) =>
      [
        '  <url>',
        `    <loc>${abs(p)}</loc>`,
        ...(e.lastmod ? [`    <lastmod>${e.lastmod.slice(0, 10)}</lastmod>`] : []),
        ...links,
        '  </url>',
      ].join('\n'),
    )
  })
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n')
}
