// «Повторить неудачные»: POST /api/admin/newsletters/:id/retry → { queued }
export default defineEventHandler(async (event) => {
  await requireAccess(event, 'newsletter', 'edit')
  return { queued: await retryNewsletterFailed(idParam(event)) }
})
