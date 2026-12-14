// Журнал отправки письма: GET /api/admin/newsletters/:id/sends → { sends, counts }
export default defineEventHandler(async (event) => {
  await requireAccess(event, 'newsletter', 'view')
  return await loadNewsletterSends(idParam(event))
})
