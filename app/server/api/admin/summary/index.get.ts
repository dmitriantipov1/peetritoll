// Сводка: GET /api/admin/summary?year=2026 (8.10). Заявки — только видов, доступных сотруднику,
// магазин — с доступом к «Заказам»; без того и другого — 403. Только числа, без имён и контактов.
import { z } from 'zod'
import { accessTo } from '#shared/access'
import { todayInTallinn } from '#shared/dates'
import type { Summary } from '#shared/summary'

const querySchema = z.object({
  year: z.coerce.number().int().min(2020).max(2100).optional(),
})

export default defineEventHandler(async (event): Promise<Summary> => {
  const user = await requireAdminUser(event)
  if (!requestTypesFor(user).length && accessTo(user.role, user.permissions, 'orders') === 'none') {
    throw createError({ statusCode: 403, message: 'Нет доступа к сводке' })
  }
  const { year } = validateWith(querySchema)(getQuery(event))
  return await loadSummary(user, year ?? Number(todayInTallinn().slice(0, 4)))
})
