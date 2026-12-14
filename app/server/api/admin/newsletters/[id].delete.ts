// Удалить черновик: DELETE /api/admin/newsletters/:id. Отправленное не удаляется — 409
export default defineEventHandler(async (event) => {
  await requireAccess(event, 'newsletter', 'edit')
  await deleteNewsletter(idParam(event))
  return { ok: true }
})
