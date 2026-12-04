// Удалить автора: DELETE /api/admin/authors/:id (его блоки и тексты — вместе с ним)
export default defineEventHandler(async (event) => {
  await requireAccess(event, 'authors', 'edit')
  await deleteAuthor(idParam(event))
  return { ok: true }
})
