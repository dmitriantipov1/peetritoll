// Шапка сайта: GET /api/site/nav?locale=ru — какие разделы включены, чтобы в выпадающих списках
// «О нас» и «Услуги» (20.11.2026) не было ссылок на выключенные: новости, Pakri Express, аудиогид
// (он часть «Экскурсий и поездок»). Меню и бронь стола — для разметки ресторана (8.8).
// «Музей» (12.12.2026): есть ли на его странице мероприятия и авторы на этом языке.
// «Ресторан» и «Магазин» (14.12.2026): есть ли галерея; категории магазина, где есть товары на этом языке.
// Выключенного раздела нет и в верхнем меню (22.12.2026): ресторан, музей, услуги, магазин, страницы меню
import { eq } from 'drizzle-orm'
import { isContentLocale } from '#shared/locales'
import { galleryPhotos } from '../../db/schema'

export default defineEventHandler(async (event) => {
  const { locale } = getQuery(event)
  if (!isContentLocale(locale)) throw createError({ statusCode: 400, message: 'Неизвестный язык' })
  const sections = await readSections()
  const shown = (key: keyof typeof sections) =>
    sections[key].enabled && sections[key].locales[locale]
  return {
    restaurant: shown('restaurant'),
    museum: shown('museum'),
    shop: shown('shop'),
    banquet: shown('banquet'),
    group: shown('group'),
    news: shown('news'),
    services: shown('services'),
    pakri: shown('pakri'),
    events: shown('events'),
    authors: (await loadSiteAuthors(locale)).length > 0,
    gallery:
      shown('restaurant') &&
      shown('gallery') &&
      !!(await useDb().query.galleryPhotos.findFirst({
        where: eq(galleryPhotos.isVisible, true),
        columns: { id: true },
      })),
    shopCategories: (await loadSiteShop(locale))?.categories ?? [],
    menu: shown('menu'),
    booking: shown('restaurant') && shown('booking'),
  }
})
