// Разметка schema.org на странице (8.8): один <script type="application/ld+json"> с @graph.
// Что писать — shared/schema-org.ts; base — полный адрес сайта, как у превью для соцсетей.
//
// useJsonLd(({ base, url }) => [eventLd(item, url, base, contacts)])
import { jsonLdText, venueLd, type JsonLd } from '#shared/schema-org'

export function useJsonLd(build: (ctx: { base: string; url: string }) => (JsonLd | null)[]) {
  const route = useRoute()
  const base = (useRuntimeConfig().public.i18n.baseUrl || useRequestURL().origin).replace(/\/$/, '')
  const items = computed(() =>
    build({ base, url: `${base}${route.path}` }).filter((x): x is JsonLd => !!x),
  )
  useHead({
    script: () =>
      items.value.length
        ? [{ key: 'ld-json', type: 'application/ld+json', innerHTML: jsonLdText(items.value) }]
        : [],
  })
}

/** Ресторан или музей с адресом и часами из «Контактов» — главная, «Ресторан», «Контакты», «Музей» */
// Без await: тот же запрос ждёт страница или подвал, а после await Nuxt теряет контекст страницы
export function useVenueLd(kind: 'restaurant' | 'museum') {
  const localePath = useLocalePath()
  const { data: contacts } = useSiteContacts()
  const { data: nav } = useSiteNav()
  // Адрес ресторана — главная, музея — «Музей», на языке страницы, где бы разметка ни стояла
  useJsonLd(({ base }) => [
    contacts.value
      ? venueLd({
          kind,
          base,
          url: `${base}${localePath(kind === 'museum' ? '/museum' : '/')}`,
          contacts: contacts.value,
          image: `${base}/images/og-default.jpg`,
          menuUrl: nav.value?.menu ? `${base}${localePath('/menu')}` : null,
          reservations: nav.value?.booking,
        })
      : null,
  ])
}
