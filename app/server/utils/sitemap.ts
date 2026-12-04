// Карта сайта (8.8, слой 2): что сейчас видит гость. Правила и XML — shared/sitemap.ts.
// Раздел выключен или скрыт на языке (5.2) — его страниц на этом языке нет. Материал и товар —
// на языках показа (8.5), где есть свой перевод: без перевода страница показывает эстонский
// текст, в поиск её не предлагаем. Доступно в серверном коде без импорта.
import { eq } from 'drizzle-orm'
import { materials, products } from '../db/schema'
import { contentLocales, type ContentLocale } from '#shared/locales'
import { materialStatus, type MaterialType } from '#shared/materials'
import { sitemapSections, type SitemapEntry } from '#shared/sitemap'

const materialPath: Record<MaterialType, string> = { news: '/news', event: '/events', page: '' }

export async function loadSitemapEntries(): Promise<SitemapEntry[]> {
  const db = useDb()
  const sections = await readSections()
  const shown = (key: keyof typeof sections | null, l: ContentLocale) =>
    !key || (sections[key].enabled && sections[key].locales[l])

  const fixed: SitemapEntry[] = sitemapSections.map(({ path, section }) => ({
    paths: Object.fromEntries(
      contentLocales.filter((l) => shown(section, l)).map((l) => [l, `/${l}${path}`]),
    ),
    ...(path === '' ? { xDefault: '/' } : {}),
  }))

  const [materialRows, productRows, authorRows] = await Promise.all([
    db.query.materials.findMany({
      where: eq(materials.state, 'published'),
      with: { translations: true, event: true },
    }),
    db.query.products.findMany({
      where: eq(products.state, 'published'),
      with: { translations: true, category: true, variants: true },
    }),
    db.query.authors.findMany({ with: { translations: true } }),
  ])

  const materialSection = { news: 'news', event: 'events', page: null } as const
  const fromMaterials = materialRows.flatMap((m): SitemapEntry[] => {
    const status = materialStatus({
      state: m.state,
      publishAt: m.publishAt?.toISOString() ?? null,
      event: m.event,
    })
    // Новость и страница — только опубликованные; мероприятие и в архиве открыто
    if (status === 'planned' || (status === 'archived' && m.type !== 'event')) return []
    if (m.type === 'event' && !m.event) return []
    const paths = Object.fromEntries(
      m.translations
        .filter((t) => m.locales.includes(t.locale) && shown(materialSection[m.type], t.locale))
        .map((t) => [t.locale, `/${t.locale}${materialPath[m.type]}/${t.slug}`]),
    )
    return [{ paths, lastmod: m.updatedAt.toISOString() }]
  })

  // В продаже — в видимой категории и хотя бы один вариант можно купить (как в каталоге)
  const fromProducts = productRows.flatMap((p): SitemapEntry[] => {
    if (!p.category.isVisible || !p.variants.some((v) => v.isAvailable)) return []
    const paths = Object.fromEntries(
      p.translations
        .filter((t) => p.locales.includes(t.locale) && shown('shop', t.locale))
        .map((t) => [t.locale, `/${t.locale}/shop/${t.slug}`]),
    )
    return [{ paths, lastmod: p.updatedAt.toISOString() }]
  })

  // Авторы (7.2): на языках, где автор включён и есть свой перевод, и «Музей» показан
  const fromAuthors = authorRows.map((a): SitemapEntry => ({
    paths: Object.fromEntries(
      a.translations
        .filter((t) => a.locales.includes(t.locale) && shown('museum', t.locale))
        .map((t) => [t.locale, `/${t.locale}/authors/${a.slug}`]),
    ),
    lastmod: a.updatedAt.toISOString(),
  }))

  return [...fixed, ...fromMaterials, ...fromProducts, ...fromAuthors]
}

/** Адрес сайта для полных ссылок: из настроек, в разработке — из запроса */
export function siteBaseUrl(event: Parameters<typeof getRequestURL>[0]): string {
  const base = useRuntimeConfig(event).public.i18n.baseUrl || getRequestURL(event).origin
  return base.replace(/\/$/, '')
}
