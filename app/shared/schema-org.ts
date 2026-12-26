// Разметка schema.org (8.8, слой 2): JSON-LD для поисковиков — ресторан и музей, меню, мероприятие,
// новость, товар, «хлебные крошки». Только то, что и так есть на странице: рейтинга, среднего чека
// и прочего, чего на сайте нет, не пишем. Адреса — полные (base + путь), цены — в евро.
// Вставляет на страницу useJsonLd (app/composables/useJsonLd.ts).
import type { DayHours } from './contacts'
import { fromTallinnLocal } from './dates'
import type { SiteContacts } from './site-contacts'
import type { SiteEventPage } from './site-events'
import type { SiteMenu } from './site-menu'
import type { SiteNewsItem } from './site-news'
import type { SiteProduct } from './site-shop'
import { SITE_NAME } from './seo'

export type JsonLd = Record<string, unknown>

/** Как ещё называют заведение: на старом сайте и в Google Картах */
const ALTERNATE_NAMES = ['Peetri Toll', 'Петровская Таможня']

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

const euros = (cents: number) => (cents / 100).toFixed(2)

/** Часы работы: дни с одинаковыми часами — одной записью; выходные не пишем */
export function openingHours(week: DayHours[]): JsonLd[] {
  const groups = new Map<string, string[]>()
  week.forEach((d, i) => {
    if (!d.open) return
    const key = `${d.from}-${d.to}`
    groups.set(key, [...(groups.get(key) ?? []), DAYS[i]!])
  })
  return [...groups].map(([key, days]) => {
    const [opens, closes] = key.split('-')
    return { '@type': 'OpeningHoursSpecification', dayOfWeek: days, opens, closes }
  })
}

/** «2026-11-28» + «18:00» → «2026-11-28T18:00:00+02:00» (смещение Таллина на эту дату) */
export function tallinnDateTime(date: string, time: string | null): string {
  if (!time) return date
  const local = `${date}T${time}`
  const offsetMin = Math.round(
    (new Date(`${local}:00Z`).getTime() - fromTallinnLocal(local).getTime()) / 60000,
  )
  const sign = offsetMin < 0 ? '-' : '+'
  const abs = Math.abs(offsetMin)
  const hh = String(Math.floor(abs / 60)).padStart(2, '0')
  const mm = String(abs % 60).padStart(2, '0')
  return `${local}:00${sign}${hh}:${mm}`
}

function postalAddress(contacts: SiteContacts): JsonLd {
  // Адрес в «Контактах» — одной строкой («Mere 10, Paldiski 76805»), так и отдаём
  return { '@type': 'PostalAddress', streetAddress: contacts.address, addressCountry: 'EE' }
}

export interface VenueInput {
  kind: 'restaurant' | 'museum'
  base: string
  /** Адрес страницы, на которой разметка: /ru/contacts */
  url: string
  contacts: SiteContacts
  /** Картинка дома: /images/og-default.jpg */
  image: string
  /** Адрес меню, если раздел показан */
  menuUrl?: string | null
  /** Бронь стола на сайте включена */
  reservations?: boolean
}

/** Ресторан («Ресторан», главная, «Контакты») или музей («Музей»): адрес, связь, часы */
export function venueLd(v: VenueInput): JsonLd {
  const c = v.contacts
  const sameAs = [c.facebook, c.instagram, c.google, c.tripadvisor, c.foursquare].filter(Boolean)
  return {
    '@type': v.kind === 'restaurant' ? 'Restaurant' : 'Museum',
    '@id': `${v.base}/#${v.kind}`,
    name: SITE_NAME,
    alternateName: ALTERNATE_NAMES,
    url: v.url,
    image: v.image,
    address: postalAddress(c),
    ...(c.phone ? { telephone: c.phone } : {}),
    ...(c.email ? { email: c.email } : {}),
    ...(c.mapUrl ? { hasMap: c.mapUrl } : {}),
    openingHoursSpecification: openingHours(c.week),
    ...(c.specialDays.length
      ? {
          specialOpeningHoursSpecification: c.specialDays.map((d) => ({
            '@type': 'OpeningHoursSpecification',
            validFrom: d.date,
            validThrough: d.date,
            // Закрыто весь день — так это записывает schema.org
            opens: d.open ? d.from : '00:00',
            closes: d.open ? d.to : '00:00',
          })),
        }
      : {}),
    ...(v.kind === 'restaurant' && v.menuUrl ? { hasMenu: v.menuUrl } : {}),
    ...(v.kind === 'restaurant' ? { acceptsReservations: !!v.reservations } : {}),
    ...(sameAs.length ? { sameAs } : {}),
  }
}

// Отметки блюд, у которых есть пара в schema.org
const DIETS: Record<string, string> = {
  vegan: 'https://schema.org/VeganDiet',
  veg: 'https://schema.org/VegetarianDiet',
  gf: 'https://schema.org/GlutenFreeDiet',
  lf: 'https://schema.org/LowLactoseDiet',
}
const dietsOf = (codes: string[]) => codes.flatMap((c) => (DIETS[c] ? [DIETS[c]] : []))

/** Основное меню: разделы и блюда с ценами; у блюда с несколькими порциями — цена каждой */
export function menuLd(menu: SiteMenu, url: string, base: string): JsonLd {
  return {
    '@type': 'Menu',
    url,
    hasMenuSection: menu.categories.map((cat) => ({
      '@type': 'MenuSection',
      name: cat.name,
      url: `${url}#${cat.slug}`,
      hasMenuItem: cat.dishes.map((d) => ({
        '@type': 'MenuItem',
        name: d.name,
        ...(d.description ? { description: d.description } : {}),
        ...(d.photo ? { image: absUrl(d.photo.url, base) } : {}),
        ...(dietsOf(d.diet).length ? { suitableForDiet: dietsOf(d.diet) } : {}),
        offers: d.portions.map((p) => ({
          '@type': 'Offer',
          ...(p.label ? { name: p.label } : {}),
          price: euros(p.priceCents),
          priceCurrency: 'EUR',
        })),
      })),
    })),
  }
}

/** Мероприятие: дата и время по Таллину, место — таверна */
export function eventLd(e: SiteEventPage, url: string, base: string, contacts: SiteContacts) {
  return {
    '@type': 'Event',
    name: e.title,
    url,
    startDate: tallinnDateTime(e.date, e.startTime),
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    ...(e.seo.description ? { description: e.seo.description } : {}),
    ...(e.poster ? { image: absUrl(e.poster.url, base) } : {}),
    location: {
      '@type': 'Place',
      name: e.place ? `${SITE_NAME}, ${e.place}` : SITE_NAME,
      address: postalAddress(contacts),
    },
    organizer: { '@type': 'Organization', name: SITE_NAME, url: base },
  } satisfies JsonLd
}

/** Новость: заголовок, дата выхода, обложка, издатель — таверна */
export function newsArticleLd(n: SiteNewsItem, url: string, base: string): JsonLd {
  return {
    '@type': 'NewsArticle',
    headline: n.title,
    url,
    mainEntityOfPage: url,
    datePublished: n.publishedAt,
    ...(n.seo.description ? { description: n.seo.description } : {}),
    ...(n.cover ? { image: absUrl(n.cover.url, base) } : {}),
    ...(n.tags.length ? { keywords: n.tags.join(', ') } : {}),
    author: { '@type': 'Organization', name: SITE_NAME, url: base },
    publisher: {
      '@type': 'Organization',
      name: SITE_NAME,
      url: base,
      logo: { '@type': 'ImageObject', url: `${base}/images/logo.svg` },
    },
  }
}

/** Товар: цена (несколько вариантов с разной ценой — «от … до …»), наличие */
export function productLd(p: SiteProduct, url: string, base: string): JsonLd {
  const prices = p.variants.map((v) => v.priceCents)
  const inStock = p.variants.some((v) => v.stock === null || v.stock > 0)
  const availability = `https://schema.org/${inStock ? 'InStock' : 'SoldOut'}`
  const offers =
    new Set(prices).size > 1
      ? {
          '@type': 'AggregateOffer',
          lowPrice: euros(Math.min(...prices)),
          highPrice: euros(Math.max(...prices)),
          offerCount: prices.length,
          priceCurrency: 'EUR',
          availability,
        }
      : {
          '@type': 'Offer',
          price: euros(prices[0] ?? p.priceCents),
          priceCurrency: 'EUR',
          availability,
          url,
        }
  return {
    '@type': 'Product',
    name: p.name,
    url,
    ...(p.seo.description ? { description: p.seo.description } : {}),
    ...(p.photos.length ? { image: p.photos.map((ph) => absUrl(ph.url, base)) } : {}),
    category: p.categoryName,
    brand: { '@type': 'Brand', name: SITE_NAME },
    offers,
  }
}

/** «Хлебные крошки»: главная → раздел → страница */
export function breadcrumbLd(items: { name: string; url: string }[]): JsonLd {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: it.name,
      item: it.url,
    })),
  }
}

/** Адрес картинки полностью; внешние (фото блюд со старого сайта) — как есть */
export function absUrl(path: string, base: string): string {
  return /^https?:\/\//.test(path) ? path : `${base}${path}`
}

/** Текст для <script type="application/ld+json">: «</script>» внутри не закроет тег */
export function jsonLdText(items: JsonLd[]): string {
  const doc = { '@context': 'https://schema.org', '@graph': items }
  return JSON.stringify(doc).replace(/</g, '\\u003c')
}
