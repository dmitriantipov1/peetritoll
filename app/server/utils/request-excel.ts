// Excel к заявке на банкет и группу (7.1): рабочий документ, а не отчёт. Заказчица дописывает
// в пустые колонки «Предложение заведения» и «Комментарий» и согласует с гостем офлайн.
// Язык — гостя, то есть версии сайта, с которой пришла заявка (просьба заказчицы 15.12.2026):
// подписи, категории и блюда. Тексты et/en — проверить переводчику. Письмо персоналу — по-русски.
// Формат строго .xlsx: CSV с кириллицей Excel открывает кракозябрами. Файл не защищаем.
import ExcelJS from 'exceljs'
import type { RequestRow } from '../db/schema'
import type { banquetOccasions, RequestCalcLine } from '#shared/requests'
import { fullDate, todayInTallinn } from '#shared/dates'
import { catalogUnitPer, type CatalogUnit } from '#shared/catalog'
import { pickTranslation, type ContentLocale } from '#shared/locales'
import type { Localized } from '#shared/menu'
import { slugify } from '#shared/slug'

const EURO = '#,##0.00 "€"'

interface Words {
  file: { banquet: string; group: string; guest: string }
  sheet: string
  title: (type: 'banquet' | 'group', id: number) => string
  guest: string
  phone: string
  date: string
  noDate: string
  time: string
  noTime: string
  guests: string
  occasion: string
  occasions: Record<(typeof banquetOccasions)[number], string>
  agency: string
  lunch: string
  noLunch: string
  comment: string
  category: string
  dish: string
  price: string
  qty: string
  menu: string
  perPerson: string
  people: string
  sum: string
  offer: string
  note: string
  estimate: string
  /** «Сёмга (за кг)»: цена не за порцию */
  per: Record<Exclude<CatalogUnit, 'portion'>, string>
  priced: (date: string) => string
}

const W: Record<ContentLocale, Words> = {
  ru: {
    file: { banquet: 'banket', group: 'gruppa', guest: 'gost' },
    sheet: 'Расчёт',
    title: (type, id) => `${type === 'group' ? 'Группа' : 'Банкет'} № ${id}`,
    guest: 'Гость',
    phone: 'Телефон',
    date: 'Дата',
    noDate: 'не указана',
    time: 'Время',
    noTime: 'не указано',
    guests: 'Гостей',
    occasion: 'Повод',
    occasions: {
      birthday: 'День рождения или юбилей',
      wedding: 'Свадьба',
      corporate: 'Корпоратив',
      memorial: 'Поминки',
      other: 'Другое',
    },
    agency: 'Группа или агентство',
    lunch: 'Обед',
    noLunch: 'не выбрали — обсудить',
    comment: 'Комментарий гостя',
    category: 'Категория',
    dish: 'Блюдо',
    price: 'Цена за единицу',
    qty: 'Количество',
    menu: 'Меню',
    perPerson: 'С человека',
    people: 'Человек',
    sum: 'Сумма',
    offer: 'Предложение заведения',
    note: 'Комментарий',
    estimate: 'Ориентировочно',
    per: {
      kg: `за ${catalogUnitPer.kg.ru}`,
      pcs: `за ${catalogUnitPer.pcs.ru}`,
      l: `за ${catalogUnitPer.l.ru}`,
      dish: `за ${catalogUnitPer.dish.ru}`,
    },
    priced: (date) =>
      `Цены — на момент отправки заявки, ${date}. Предварительный расчёт, не является офертой.`,
  },
  et: {
    file: { banquet: 'bankett', group: 'grupp', guest: 'kylaline' },
    sheet: 'Arvestus',
    title: (type, id) => `${type === 'group' ? 'Grupp' : 'Bankett'} nr ${id}`,
    guest: 'Külaline',
    phone: 'Telefon',
    date: 'Kuupäev',
    noDate: 'täpsustamisel',
    time: 'Kellaaeg',
    noTime: 'täpsustamisel',
    guests: 'Külalisi',
    occasion: 'Sündmus',
    occasions: {
      birthday: 'Sünnipäev või juubel',
      wedding: 'Pulmad',
      corporate: 'Firmaüritus',
      memorial: 'Peied',
      other: 'Muu',
    },
    agency: 'Grupp või agentuur',
    lunch: 'Lõuna',
    noLunch: 'valimata — arutame',
    comment: 'Külalise kommentaar',
    category: 'Kategooria',
    dish: 'Roog',
    price: 'Ühiku hind',
    qty: 'Kogus',
    menu: 'Menüü',
    perPerson: 'Hind inimese kohta',
    people: 'Inimesi',
    sum: 'Summa',
    offer: 'Restorani pakkumine',
    note: 'Kommentaar',
    estimate: 'Orienteeruvalt',
    per: { kg: '1 kg', pcs: '1 tk', l: '1 l', dish: '1 vaagen' },
    priced: (date) =>
      `Hinnad on taotluse saatmise hetke seisuga, ${date}. Esialgne arvestus, ei ole siduv pakkumus.`,
  },
  en: {
    file: { banquet: 'banquet', group: 'group', guest: 'guest' },
    sheet: 'Estimate',
    title: (type, id) => `${type === 'group' ? 'Group' : 'Banquet'} No. ${id}`,
    guest: 'Guest',
    phone: 'Phone',
    date: 'Date',
    noDate: 'to be agreed',
    time: 'Time',
    noTime: 'to be agreed',
    guests: 'Guests',
    occasion: 'Occasion',
    occasions: {
      birthday: 'Birthday or anniversary',
      wedding: 'Wedding',
      corporate: 'Corporate event',
      memorial: 'Memorial gathering',
      other: 'Other',
    },
    agency: 'Group or agency',
    lunch: 'Lunch',
    noLunch: 'not chosen — to be discussed',
    comment: 'Guest’s comment',
    category: 'Category',
    dish: 'Dish',
    price: 'Unit price',
    qty: 'Quantity',
    menu: 'Menu',
    perPerson: 'Price per person',
    people: 'People',
    sum: 'Amount',
    offer: 'Our suggestion',
    note: 'Comment',
    estimate: 'Approximately',
    per: { kg: 'per kg', pcs: 'per piece', l: 'per litre', dish: 'per platter' },
    priced: (date) =>
      `Prices as of the date of the request, ${date}. A preliminary estimate, not a binding offer.`,
  },
}

/** Название на языке гостя; нет перевода — эстонское, нет и его — любое (как на сайте) */
function pick(texts: Localized<string> | null, locale: ContentLocale): string {
  const rows = Object.entries(texts ?? {}).flatMap(([l, text]) =>
    text?.trim() ? [{ locale: l, text: text.trim() }] : [],
  )
  return pickTranslation(rows, locale)?.text ?? ''
}

const kindOf = (row: RequestRow) => (row.type === 'group' ? 'group' : 'banquet')

/** «bankett-1042-koit.xlsx» — вид на языке гостя, номер, фамилия латиницей */
export function requestExcelName(row: RequestRow): string {
  const { file } = W[row.locale]
  const last = slugify(row.name.trim().split(/\s+/).at(-1) ?? '') || file.guest
  return `${file[kindOf(row)]}-${row.id}-${last}.xlsx`
}

export async function requestExcel(row: RequestRow): Promise<Buffer> {
  const w = W[row.locale]
  const book = new ExcelJS.Workbook()
  book.creator = 'Peetri Toll'
  book.created = new Date()
  const sheet = book.addWorksheet(w.sheet, { views: [{ state: 'frozen', ySplit: 0 }] })
  sheet.columns = [
    { width: 22 },
    { width: 40 },
    { width: 16 },
    { width: 10 },
    { width: 14 },
    { width: 30 },
    { width: 30 },
  ]

  const title = sheet.addRow([w.title(kindOf(row), row.id)])
  title.font = { bold: true, size: 14 }
  const d = row.details
  const info: [string, string | number][] = [
    [w.guest, row.name],
    [w.phone, row.phone],
    ['E-mail', row.email ?? ''],
    // У группы дата и время необязательны — согласуют позже
    [w.date, row.visitDate ? fullDate(row.visitDate) : w.noDate],
    [w.time, row.visitTime ?? w.noTime],
    [w.guests, row.guests ?? ''],
  ]
  if (d.type === 'banquet' && d.occasion) info.push([w.occasion, w.occasions[d.occasion]])
  if (d.type === 'group' && d.agency) info.push([w.agency, d.agency])
  if (d.type === 'group' && d.menuId === null) info.push([w.lunch, w.noLunch])
  if (row.comment) info.push([w.comment, row.comment])
  for (const [label, value] of info) {
    const r = sheet.addRow([label, value])
    r.getCell(1).font = { bold: true }
  }
  sheet.addRow([])

  // Обед группы — одна строка «Меню № 3 · Путевое · цена с человека × человек»
  const groupMenu = row.calc?.lines.some((l) => l.ref.kind === 'groupMenu') ?? false
  const head = sheet.addRow([
    groupMenu ? w.menu : w.category,
    groupMenu ? w.lunch : w.dish,
    groupMenu ? w.perPerson : w.price,
    groupMenu ? w.people : w.qty,
    w.sum,
    w.offer,
    w.note,
  ])
  head.font = { bold: true }
  head.eachCell((c) => {
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE4DAC9' } }
    c.border = { bottom: { style: 'thin' } }
  })

  const lines: RequestCalcLine[] = row.calc?.lines ?? []
  const first = sheet.rowCount + 1
  for (const l of lines) {
    // Единица — к названию: в колонке количества число, его считает формула суммы
    const unit = l.unit && l.unit !== 'portion' ? ` (${w.per[l.unit]})` : ''
    const r = sheet.addRow([
      pick(l.category, row.locale),
      pick(l.names, row.locale) + unit,
      l.priceCents / 100,
      l.qty,
    ])
    // Сумма — формулой: заказчица меняет порции, сумма пересчитывается сама
    r.getCell(5).value = {
      formula: `C${r.number}*D${r.number}`,
      result: (l.priceCents * l.qty) / 100,
    }
    r.getCell(3).numFmt = EURO
    r.getCell(5).numFmt = EURO
  }
  const last = sheet.rowCount
  const total = sheet.addRow(['', w.estimate])
  total.font = { bold: true }
  total.getCell(5).value = {
    formula: lines.length ? `SUM(E${first}:E${last})` : '0',
    result: (row.calc?.totalCents ?? 0) / 100,
  }
  total.getCell(5).numFmt = EURO

  sheet.addRow([])
  const priced = row.calc ? new Date(row.calc.pricedAt) : row.createdAt
  sheet.addRow([w.priced(fullDate(todayInTallinn(priced)))]).font = { italic: true }

  return Buffer.from(await book.xlsx.writeBuffer())
}
