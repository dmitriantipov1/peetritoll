// Выгрузка лидов в Excel: POST /api/admin/leads/export { ids } → файл .xlsx.
// Номера присылает список — выгружается ровно то, что видно с фильтрами. Только тем, кто правит лиды:
// файл со всеми контактами легко унести.
import { leadsExportSchema } from '#shared/leads'
import { todayInTallinn } from '#shared/dates'

export default defineEventHandler(async (event) => {
  await requireAccess(event, 'leads', 'edit')
  const { ids } = await readBodyWith(event, leadsExportSchema)
  const rows = await loadLeadsForExport(ids)
  const file = await leadsExcel(rows)
  setResponseHeaders(event, {
    'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'content-disposition': `attachment; filename="${leadsExcelName(todayInTallinn())}"`,
    'cache-control': 'no-store',
  })
  return file
})
