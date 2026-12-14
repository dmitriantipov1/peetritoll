// Выгрузка лидов (8.2, этап 5, слой 1 — 14.12.2026): то, что видно в списке с фильтрами.
// Формат .xlsx, не CSV: CSV с кириллицей Excel открывает кракозябрами. Файл — для сервиса рассылок
// или для работы в Excel: одна строка — один контакт, даты — настоящие даты Excel.
import ExcelJS from 'exceljs'
import type { AdminLeadRow } from '#shared/leads'
import { leadCategoryNames, leadMarketingNames } from '#shared/leads'

type ExportRow = AdminLeadRow & { marketingSource: string | null }

/** «leads-2026-12-14.xlsx» */
export function leadsExcelName(day: string): string {
  return `leads-${day}.xlsx`
}

export async function leadsExcel(rows: ExportRow[]): Promise<Buffer> {
  const book = new ExcelJS.Workbook()
  book.creator = 'Peetri Toll'
  book.created = new Date()
  const sheet = book.addWorksheet('Лиды', { views: [{ state: 'frozen', ySplit: 1 }] })
  sheet.columns = [
    { header: 'Имя', key: 'name', width: 28 },
    { header: 'E-mail', key: 'email', width: 30 },
    { header: 'Телефон', key: 'phone', width: 18 },
    { header: 'Язык', key: 'locale', width: 7 },
    { header: 'Рассылка', key: 'marketing', width: 20 },
    { header: 'Согласие с', key: 'marketingAt', width: 13, style: { numFmt: 'dd.mm.yyyy' } },
    { header: 'Откуда согласие', key: 'marketingSource', width: 24 },
    { header: 'Категории', key: 'categories', width: 26 },
    { header: 'Теги', key: 'tags', width: 34 },
    { header: 'Обращений', key: 'events', width: 11 },
    {
      header: 'Последнее обращение',
      key: 'lastEventAt',
      width: 13,
      style: { numFmt: 'dd.mm.yyyy' },
    },
    { header: 'В базе с', key: 'createdAt', width: 13, style: { numFmt: 'dd.mm.yyyy' } },
  ]
  sheet.getRow(1).font = { bold: true }

  for (const r of rows) {
    sheet.addRow({
      name: r.name,
      email: r.email ?? '',
      phone: r.phone ?? '',
      locale: r.locale,
      marketing: leadMarketingNames[r.marketing],
      marketingAt: r.marketingAt ? excelDate(r.marketingAt) : null,
      marketingSource: r.marketingSource ?? '',
      categories: r.categories.map((c) => leadCategoryNames[c]).join(', '),
      tags: r.tags.map((t) => t.tag).join(', '),
      events: r.events,
      lastEventAt: excelDate(r.lastEventAt),
      createdAt: excelDate(r.createdAt),
    })
  }
  sheet.autoFilter = { from: 'A1', to: { row: 1, column: sheet.columns.length } }

  return Buffer.from(await book.xlsx.writeBuffer())
}

/** Дата в Таллинне как дата Excel без часового пояса: иначе ночная запись уедет на соседний день */
function excelDate(iso: string): Date {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Tallinn' }).format(new Date(iso))
  return new Date(`${day}T00:00:00Z`)
}
