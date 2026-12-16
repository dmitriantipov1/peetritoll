// Счётчики в боковом меню админки: GET /api/admin/nav-counts → { requests, orders, leads }
// «Заявки» — сколько новых (статус «новая») среди видов, доступных сотруднику.
// «Заказы» — сколько ждут оплаты или оплачены и не собраны; без доступа к заказам — 0.
// «Лиды» — новые контакты, которых ещё не открывали; без доступа к лидам — 0.
import { accessTo } from '#shared/access'

export default defineEventHandler(async (event) => {
  const user = await requireAdminUser(event)
  const orders =
    accessTo(user.role, user.permissions, 'orders') === 'none' ? 0 : await countNewOrders()
  const leads =
    accessTo(user.role, user.permissions, 'leads') === 'none' ? 0 : await countNewLeads()
  return { requests: await countNewRequests(user), orders, leads }
})
