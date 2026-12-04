// Новый автор: POST /api/admin/authors → { id }
import { authorInputSchema } from '#shared/authors'

export default defineEventHandler(async (event) => {
  const user = await requireAccess(event, 'authors', 'edit')
  const input = await readBodyWith(event, authorInputSchema)
  return { id: await saveAuthor(null, input, user.id) }
})
