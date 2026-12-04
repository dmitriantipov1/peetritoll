// Авторы «Музея» для админки: GET /api/admin/authors — с текстами и блоками (7.2)
export default defineEventHandler(async (event) => {
  await requireAccess(event, 'authors', 'view')
  return await loadAuthors()
})
