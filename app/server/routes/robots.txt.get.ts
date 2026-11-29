// robots.txt (8.8): собирает сервер — ссылка на карту сайта должна быть полным адресом.
// Админка и служебные запросы — не для поиска. Корзину, оформление и скачивание не закрываем:
// у них noindex на самой странице, а закрытую здесь страницу поисковик не прочтёт
export default defineEventHandler((event) => {
  setHeader(event, 'Content-Type', 'text/plain; charset=utf-8')
  return [
    'User-Agent: *',
    'Disallow: /admin',
    'Disallow: /api/',
    '',
    `Sitemap: ${siteBaseUrl(event)}/sitemap.xml`,
    '',
  ].join('\n')
})
