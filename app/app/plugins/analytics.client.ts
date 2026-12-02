// Google Analytics (8.9, 02.12.2026). ID — NUXT_PUBLIC_GA_ID; пусто (разработка) — GA нет совсем.
// Грузится только после «Принять» в баннере (Consent Mode v2, базовый режим): до согласия к Google
// не уходит ничего. Реклама запрещена всегда. Адрес страницы — без ключей и номеров
// (cleanPageLocation), админка не отправляется. Скрипт Google ставим отсюда, без встроенного
// <script> в странице — CSP (server/middleware/0.security.ts) пускает только его домены.
// События страниц и форм — через useNuxtApp().$track(имя, параметры): без согласия — ничего.
import { cleanPageLocation, isDirectionsLink, isGaCookie, isTrackedPath } from '#shared/analytics'

type Gtag = (...args: unknown[]) => void
declare global {
  interface Window {
    dataLayer?: unknown[]
    gtag?: Gtag
  }
}

export default defineNuxtPlugin((nuxtApp) => {
  const gaId = useRuntimeConfig().public.gaId as string
  const { consent } = useConsent()
  const route = useRoute()
  let loaded = false

  const allowed = () => !!gaId && consent.value === 'all' && isTrackedPath(route.path)

  function load() {
    if (loaded) return
    loaded = true
    window.dataLayer = window.dataLayer || []
    // gtag ждёт именно arguments, не массив
    window.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer!.push(arguments)
    }
    window.gtag('consent', 'default', {
      analytics_storage: 'granted',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
    })
    window.gtag('js', new Date())
    // Просмотры шлём сами — с очищенным адресом и после смены страницы без перезагрузки
    // cookies _ga живут 13 месяцев, а не 2 года по умолчанию — так написано в политике cookies (версия 2)
    window.gtag('config', gaId, { send_page_view: false, cookie_expires: 60 * 60 * 24 * 395 })
    const s = document.createElement('script')
    s.async = true
    s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`
    document.head.append(s)
  }

  /** set — чтобы и остальные события (прокрутка, переходы) несли очищенный адрес */
  function setLocation() {
    window.gtag!('set', {
      page_location: cleanPageLocation(location.href),
      page_title: document.title,
    })
  }

  function pageView() {
    if (!allowed()) return
    load()
    setLocation()
    window.gtag!('event', 'page_view')
  }

  /** Страницы нет: адрес и откуда пришли — найти живые старые ссылки и добавить переадресации (8.8) */
  function notFound() {
    if (!allowed()) return
    load()
    setLocation()
    let from = ''
    try {
      from = document.referrer ? new URL(document.referrer).hostname : ''
    } catch {
      // не адрес
    }
    window.gtag!('event', 'page_not_found', { page_referrer_host: from || '(none)' })
  }

  function track(name: string, params: Record<string, unknown> = {}) {
    if (!allowed()) return
    load()
    window.gtag!('event', name, params)
  }

  /** Гость передумал: запрещаем и убираем cookies GA */
  function revoke() {
    if (!loaded) return
    window.gtag!('consent', 'update', { analytics_storage: 'denied' })
    const host = location.hostname
    const domains = ['', host, `.${host}`, `.${host.split('.').slice(-2).join('.')}`]
    for (const c of document.cookie.split('; ')) {
      const name = c.split('=')[0]!
      if (!isGaCookie(name)) continue
      for (const d of domains) {
        document.cookie = `${name}=; Max-Age=0; path=/${d ? `; domain=${d}` : ''}`
      }
    }
  }

  if (gaId) {
    nuxtApp.hook('page:finish', () => {
      // Заголовок вкладки ставится чуть позже
      setTimeout(pageView, 0)
    })
    watch(consent, (now, before) => {
      if (now === 'all') pageView()
      else if (before === 'all') revoke()
    })
    // Ошибка 404 — показывается своя страница Nuxt, page:finish на ней не бывает
    const error = useError()
    watch(
      () => (error.value as { statusCode?: number } | null | undefined)?.statusCode,
      (code) => {
        if (code === 404) setTimeout(notFound, 0)
      },
      { immediate: true },
    )
    // Нажали телефон, почту или «как добраться»
    document.addEventListener('click', (e) => {
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
      if (!a) return
      if (a.protocol === 'tel:') track('contact_click', { method: 'phone' })
      else if (a.protocol === 'mailto:') track('contact_click', { method: 'email' })
      else if (a.dataset.track === 'directions' || isDirectionsLink(a.href))
        track('directions_click')
    })
  }

  return { provide: { track } }
})
