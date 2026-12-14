// Рассылка: GET /api/admin/newsletters → { list, audience } — письма и подписчики по языкам
export default defineEventHandler(async (event) => {
  await requireAccess(event, 'newsletter', 'view')
  const [list, audience] = await Promise.all([loadNewsletters(), newsletterAudience()])
  return { list, audience }
})
