// Какие разделы показаны на языке страницы — одним запросом на шапку и разметку ресторана (общий ключ)
export interface SiteNav {
  news: boolean
  services: boolean
  pakri: boolean
  /** Мероприятия и авторы в «Музее» на этом языке — для выпадающего списка «Музея» */
  events: boolean
  authors: boolean
  /** Галерея на странице «Ресторан» и категории магазина с товарами — для списков «Ресторана» и «Магазина» */
  gallery: boolean
  shopCategories: { slug: string; name: string }[]
  menu: boolean
  booking: boolean
}

export function useSiteNav() {
  const { locale } = useI18n()
  return useFetch<SiteNav>('/api/site/nav', { key: 'site-nav', query: { locale } })
}
