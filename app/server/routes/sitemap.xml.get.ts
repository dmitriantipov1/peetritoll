// Карта сайта для поисковиков (8.8, слой 2): /sitemap.xml, собирается из базы при запросе
import { sitemapXml } from '#shared/sitemap'

export default defineEventHandler(async (event) => {
  const xml = sitemapXml(await loadSitemapEntries(), siteBaseUrl(event))
  setHeader(event, 'Content-Type', 'application/xml; charset=utf-8')
  // Чтобы поисковик не дёргал базу на каждый заход; правка в админке видна через час
  setHeader(event, 'Cache-Control', 'public, max-age=3600')
  return xml
})
