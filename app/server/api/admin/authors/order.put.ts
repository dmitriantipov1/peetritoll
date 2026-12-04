// Порядок авторов в «Музее»: PUT /api/admin/authors/order { ids }
import { orderInputSchema } from '#shared/menu'

export default defineEventHandler(async (event) => {
  await requireAccess(event, 'authors', 'edit')
  const { ids } = await readBodyWith(event, orderInputSchema)
  await orderAuthors(ids)
  return { ok: true }
})
