// Контакты просмотрены: POST /api/admin/leads/seen { ids } → { ok: true }
// Отметка «новый» общая для всех, поэтому снимает её только тот, кто правит лиды
import { leadsSeenSchema } from '#shared/leads'

export default defineEventHandler(async (event) => {
  await requireAccess(event, 'leads', 'edit')
  const { ids } = await readBodyWith(event, leadsSeenSchema)
  await markLeadsSeen(ids)
  return { ok: true }
})
