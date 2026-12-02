// Защита на всех запросах (8.7, решение 28.11.2026): заголовки безопасности, подделка запроса
// с чужого сайта (CSRF), размер запроса. Имя с «0.» — чтобы шло раньше остальных обработчиков.
//
// CSRF: cookie сессии уже SameSite=Lax, вдобавок изменяющий запрос к /api/** из браузера должен
// прийти со своего сайта. Браузер сам ставит Sec-Fetch-Site (старые — только Origin), подделать
// их со страницы нельзя. Запросы не из браузера (curl, SumUp) этих заголовков не шлют — CSRF
// касается только браузера, а уведомлению SumUp мы всё равно не верим (5.3).

const UNSAFE = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

/** Размер тела запроса. Загрузка картинок и файлов товаров — свои ограничения */
const SITE_LIMIT = 100 * 1024
const ADMIN_LIMIT = 2 * 1024 * 1024
const isUpload = (path: string) =>
  path === '/api/admin/media' || /^\/api\/admin\/products\/\d+\/variants\/\d+\/files\//.test(path)

/** Content-Security-Policy: откуда странице можно брать скрипты, стили, картинки, шрифты */
function csp(dev: boolean, https: boolean, ga: boolean): string {
  // Google Analytics (8.9) — только если задан ID; сам скрипт грузится после согласия гостя
  const gaScript = ga ? ' https://www.googletagmanager.com' : ''
  const gaHosts = ga
    ? ' https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com'
    : ''
  return [
    "default-src 'self'",
    // Nuxt вставляет в страницу свои встроенные скрипты (данные страницы) — пока unsafe-inline
    `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''}${gaScript}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    // Обложки книг издательства — из SumUp-магазина, заставки видео — с YouTube (страница автора)
    `img-src 'self' data: blob: https://images.sumup.com https://i.ytimg.com${gaHosts}`,
    // Проигрыватель YouTube без cookies — на странице Галины Малютиной, по нажатию
    'frame-src https://www.youtube-nocookie.com',
    "media-src 'self'",
    // В разработке — ещё живое обновление страниц Vite по WebSocket
    `connect-src 'self'${dev ? ' ws: wss:' : ''}${gaHosts}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    // Встроить сайт в чужую страницу нельзя (подложить невидимую кнопку). В разработке — свои
    // iframe Nuxt DevTools
    `frame-ancestors ${dev ? "'self'" : "'none'"}`,
    ...(https ? ['upgrade-insecure-requests'] : []),
  ].join('; ')
}

export default defineEventHandler((event) => {
  const dev = import.meta.dev
  const https = siteUrl().startsWith('https://')
  setResponseHeaders(event, {
    'content-security-policy': csp(dev, https, !!useRuntimeConfig(event).public.gaId),
    'x-content-type-options': 'nosniff',
    'x-frame-options': dev ? 'SAMEORIGIN' : 'DENY',
    'referrer-policy': 'strict-origin-when-cross-origin',
    'permissions-policy': 'camera=(), microphone=(), geolocation=(), usb=(), payment=()',
    'cross-origin-opener-policy': 'same-origin',
    // Браузер год ходит к нам только по https — когда сайт на https
    ...(https ? { 'strict-transport-security': 'max-age=31536000; includeSubDomains' } : {}),
  })

  const path = event.path.split('?')[0]!
  if (!path.startsWith('/api/') || !UNSAFE.has(event.method)) return

  // Подделка запроса с чужого сайта
  if (path !== '/api/site/orders/sumup') {
    const site = getRequestHeader(event, 'sec-fetch-site')
    const origin = getRequestHeader(event, 'origin')
    const foreign = site
      ? site !== 'same-origin' && site !== 'none'
      : !!origin && origin !== 'null' && new URL(origin).host !== getRequestHost(event)
    if (foreign) throw createError({ statusCode: 403, message: 'Запрос с чужого сайта' })
  }

  // Размер запроса: не читаем в память гигантское тело
  if (!isUpload(path)) {
    const length = Number(getRequestHeader(event, 'content-length') ?? 0)
    const limit = path.startsWith('/api/admin/') ? ADMIN_LIMIT : SITE_LIMIT
    if (length > limit) throw createError({ statusCode: 413, message: 'Слишком большой запрос' })
  }
})
