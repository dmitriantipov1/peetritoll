// «Отправить подписчикам»: POST /api/admin/newsletters/:id/send → { queued, skipped }.
// Получатели фиксируются сейчас, письма уходят очередью (server/utils/newsletters.ts)
export default defineEventHandler(async (event) => {
  await requireAccess(event, 'newsletter', 'edit')
  return await startNewsletter(idParam(event))
})
