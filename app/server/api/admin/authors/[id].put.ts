// Сохранить автора целиком: PUT /api/admin/authors/:id (тексты, блоки, элементы)
import { authorInputSchema } from '#shared/authors'

export default defineEventHandler(async (event) => {
  const user = await requireAccess(event, 'authors', 'edit')
  const input = await readBodyWith(event, authorInputSchema)
  return { id: await saveAuthor(idParam(event), input, user.id) }
})
