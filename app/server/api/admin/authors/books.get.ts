// Книги для блока «Книги» на странице автора: GET /api/admin/authors/books — товары магазина
// (id и название), без права на «Товары»: выбрать книгу может тот, кто ведёт авторов
export default defineEventHandler(async (event) => {
  await requireAccess(event, 'authors', 'view')
  return await loadAuthorBookOptions()
})
