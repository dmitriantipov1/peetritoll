// Страница автора: GET /api/site/authors/item?locale=ru&slug=kirillov (7.2). Нет автора, он
// выключен на этом языке или «Музей» скрыт — 404
import { isContentLocale } from '#shared/locales'

export default defineEventHandler(async (event) => {
  const { locale, slug } = getQuery(event)
  if (!isContentLocale(locale)) throw createError({ statusCode: 400, message: 'Неизвестный язык' })
  if (typeof slug !== 'string' || !slug) {
    throw createError({ statusCode: 400, message: 'Нет адреса автора' })
  }
  const author = await loadSiteAuthor(slug, locale)
  if (!author) throw createError({ statusCode: 404, message: 'Автор не найден' })
  return author
})
