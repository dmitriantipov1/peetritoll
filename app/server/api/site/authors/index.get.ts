// Авторы для «Музея»: GET /api/site/authors?locale=ru — карточки в порядке из админки (7.2),
// только включённые на этом языке. «Музей» скрыт — пусто
import { isContentLocale } from '#shared/locales'

export default defineEventHandler(async (event) => {
  const { locale } = getQuery(event)
  if (!isContentLocale(locale)) throw createError({ statusCode: 400, message: 'Неизвестный язык' })
  return await loadSiteAuthors(locale)
})
