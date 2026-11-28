// «Выслать ссылки повторно» (7.4): POST /api/admin/orders/:id/links { email } → карточка заказа.
// Прежние ссылки перестают работать, срок и счётчик — с нуля. Право «Заказы магазина» — правит
import { resendLinksSchema, type AdminOrder } from '#shared/orders'

export default defineEventHandler(async (event): Promise<AdminOrder> => {
  await requireAccess(event, 'orders', 'edit')
  const id = idParam(event)
  const { email } = await readBodyWith(event, resendLinksSchema)
  await resendDownloads(id, email)
  return await loadOrder(id)
})
