// Письмо рассылки: GET /api/admin/newsletters/:id → { newsletter, audience }
export default defineEventHandler(async (event) => {
  await requireAccess(event, 'newsletter', 'view')
  const [newsletter, audience] = await Promise.all([
    loadNewsletter(idParam(event)),
    newsletterAudience(),
  ])
  return { newsletter, audience }
})
