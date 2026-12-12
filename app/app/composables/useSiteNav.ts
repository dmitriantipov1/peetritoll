// Какие разделы показаны на языке страницы — одним запросом на шапку и разметку ресторана (общий ключ)
export interface SiteNav {
  news: boolean
  services: boolean
  pakri: boolean
  /** Мероприятия и авторы в «Музее» на этом языке — для выпадающего списка «Музея» */
  events: boolean
  authors: boolean
  menu: boolean
  booking: boolean
}

export function useSiteNav() {
  const { locale } = useI18n()
  return useFetch<SiteNav>('/api/site/nav', { key: 'site-nav', query: { locale } })
}
