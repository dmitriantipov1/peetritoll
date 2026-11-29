// Заголовок, описание и превью для соцсетей на публичной странице (8.8).
// hreflang, canonical и og:locale ставит макет (layouts/default.vue, из i18n), здесь — остальное.
//
// useSeo(() => ({ title: item.value?.title, seo: item.value?.seo, image: item.value?.cover }))
// - title — название страницы, к нему допишется «— Tavern Peetri Toll»; fullTitle — целиком (главная);
// - seo — что отдал сервер: свой заголовок из админки и готовое описание;
// - description — описание раздела сайта (переводы seo.*), если seo нет;
// - image — картинка превью, иначе общая; noindex — служебная страница, не для поиска.
import type { MediaImage } from '#shared/media'
import { pageTitle, SITE_NAME, type SiteSeo } from '#shared/seo'

export interface SeoInput {
  title?: string | null
  fullTitle?: string | null
  seo?: SiteSeo | null
  description?: string | null
  image?: MediaImage | string | null
  /** article — новость и мероприятие */
  type?: 'website' | 'article'
  noindex?: boolean
}

/** Общая картинка превью — картина из героя главной, 1200 × 630, как просят соцсети */
const DEFAULT_IMAGE = '/images/og-default.jpg'

export function useSeo(input: () => SeoInput) {
  const route = useRoute()
  // Абсолютные адреса нужны соцсетям; адрес сайта — из настроек, в разработке — из запроса
  const base = (useRuntimeConfig().public.i18n.baseUrl || useRequestURL().origin).replace(/\/$/, '')
  const abs = (path: string) => (/^https?:\/\//.test(path) ? path : `${base}${path}`)

  const v = computed(input)
  const title = computed(
    () => v.value.seo?.title || v.value.fullTitle || pageTitle(v.value.title ?? ''),
  )
  const description = computed(() => v.value.seo?.description || v.value.description || '')
  const image = computed(() => {
    const img = v.value.image
    return abs(typeof img === 'string' ? img : (img?.url ?? DEFAULT_IMAGE))
  })

  useSeoMeta({
    title,
    description: () => description.value || undefined,
    ogTitle: title,
    ogDescription: () => description.value || undefined,
    ogImage: image,
    ogType: () => v.value.type ?? 'website',
    ogUrl: () => abs(route.path),
    ogSiteName: SITE_NAME,
    twitterCard: 'summary_large_image',
    robots: () => (v.value.noindex ? 'noindex, nofollow' : undefined),
  })
}
