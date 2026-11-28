// Ссылки на скачивание цифровых покупок (7.4, решение 28.11.2026). Доступно в серверном коде без импорта.
//
// issueDownloads — после оплаты: по ссылке на каждую цифровую строку заказа, ключи возвращаются
// один раз — для письма (в базе только отпечаток). Повторная выдача стирает прежние ссылки.
// Ссылка ведёт на страницу /<язык>/download/<ключ>, файл отдаёт serveDownload — с проверкой
// срока и счётчика. Почтовые сервисы, открывающие ссылки из писем, скачиваний не тратят.
import { createHash, randomBytes } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import type { H3Event } from 'h3'
import { and, eq, gt, inArray, lt, sql } from 'drizzle-orm'
import { orderDownloads, orderHistory, orderItems, orders, productFiles } from '../db/schema'
import {
  DOWNLOAD_LINK_DAYS,
  DOWNLOAD_MAX,
  pickFileLocale,
  type AdminOrderDownload,
  type DownloadLink,
  type SiteDownload,
} from '#shared/orders'
import type { ContentLocale } from '#shared/locales'

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex')

/** Ключ из адреса: 43 знака base64url (32 случайных байта) */
export function isDownloadToken(v: unknown): v is string {
  return typeof v === 'string' && /^[\w-]{43}$/.test(v)
}

/** Файлы варианта по языкам */
async function variantFiles(variantIds: number[]) {
  if (!variantIds.length) return []
  return useDb().select().from(productFiles).where(inArray(productFiles.variantId, variantIds))
}

/**
 * Выдать ссылки на цифровые строки заказа (прежние — стереть). Строка без файла ни на одном
 * языке — без ссылки, в историю «нет файла». Возвращает ссылки для письма.
 */
export async function issueDownloads(orderId: number, sentTo: string): Promise<DownloadLink[]> {
  const o = await useDb().query.orders.findFirst({
    where: eq(orders.id, orderId),
    with: { items: { orderBy: (i, { asc }) => [asc(i.sort)] } },
  })
  if (!o) return []
  const digital = o.items.filter((i) => i.kind === 'digital')
  if (!digital.length) return []
  const files = await variantFiles(digital.map((i) => i.variantId).filter((x): x is number => !!x))
  const expiresAt = new Date(Date.now() + DOWNLOAD_LINK_DAYS * 24 * 3600_000)

  const links: DownloadLink[] = []
  const missing: string[] = []
  const rows: (typeof orderDownloads.$inferInsert)[] = []
  for (const i of digital) {
    const has = files.filter((f) => f.variantId === i.variantId).map((f) => f.locale)
    const locale = pickFileLocale(has, o.locale)
    const title = i.label ? `${i.name} (${i.label})` : i.name
    if (!locale) {
      missing.push(title)
      continue
    }
    const token = randomBytes(32).toString('base64url')
    rows.push({
      orderId,
      orderItemId: i.id,
      tokenHash: hashToken(token),
      fileLocale: locale,
      expiresAt,
      maxDownloads: DOWNLOAD_MAX,
      sentTo,
    })
    links.push({ name: i.name, label: i.label, url: `${siteUrl()}/${o.locale}/download/${token}` })
  }
  await useDb().transaction(async (tx) => {
    await tx.delete(orderDownloads).where(eq(orderDownloads.orderId, orderId))
    if (rows.length) await tx.insert(orderDownloads).values(rows)
    if (missing.length) {
      await tx.insert(orderHistory).values({
        orderId,
        kind: 'notified',
        note: `Нет файла для скачивания: ${missing.join(', ')} — загрузите в «Товарах» и вышлите ссылки повторно`,
      })
    }
  })
  return links
}

/** Ссылки перестают работать: заказ отменён */
export async function revokeDownloads(orderId: number) {
  await useDb().delete(orderDownloads).where(eq(orderDownloads.orderId, orderId))
}

/** Ссылка с её строкой заказа и файлом (файл — текущий: заменили в админке — отдаём новый) */
async function findDownload(token: string) {
  const [row] = await useDb()
    .select({ d: orderDownloads, item: orderItems, status: orders.status })
    .from(orderDownloads)
    .innerJoin(orderItems, eq(orderItems.id, orderDownloads.orderItemId))
    .innerJoin(orders, eq(orders.id, orderDownloads.orderId))
    .where(eq(orderDownloads.tokenHash, hashToken(token)))
    .limit(1)
  if (!row || row.status === 'cancelled' || !row.item.variantId) return null
  const [file] = await useDb()
    .select()
    .from(productFiles)
    .where(
      and(
        eq(productFiles.variantId, row.item.variantId),
        eq(productFiles.locale, row.d.fileLocale),
      ),
    )
    .limit(1)
  return file ? { ...row, file } : null
}

/** Страница скачивания: что за файл, сколько осталось, можно ли скачать */
export async function loadDownload(token: string): Promise<SiteDownload> {
  const found = await findDownload(token)
  if (!found) return { state: 'missing' }
  const { d, item, file } = found
  const left = d.maxDownloads - d.downloads
  return {
    state: d.expiresAt <= new Date() ? 'expired' : left <= 0 ? 'used' : 'ok',
    orderId: d.orderId,
    name: item.name,
    label: item.label,
    filename: file.filename,
    size: file.size,
    expiresAt: d.expiresAt.toISOString(),
    left: Math.max(0, left),
  }
}

/**
 * Отдать файл по ссылке: счётчик +1 одним запросом с проверкой срока и остатка —
 * два одновременных скачивания не превысят лимит. Скачивание — в историю заказа.
 */
export async function serveDownload(event: H3Event, token: string) {
  const found = await findDownload(token)
  if (!found) throw createError({ statusCode: 404, message: 'Ссылка не найдена' })
  const full = productFilePath(found.file.path)
  const info = await stat(full).catch(() => null)
  if (!info) throw createError({ statusCode: 404, message: 'Файла нет на диске' })

  const [counted] = await useDb()
    .update(orderDownloads)
    .set({ downloads: sql`${orderDownloads.downloads} + 1`, lastDownloadAt: new Date() })
    .where(
      and(
        eq(orderDownloads.id, found.d.id),
        gt(orderDownloads.expiresAt, new Date()),
        lt(orderDownloads.downloads, orderDownloads.maxDownloads),
      ),
    )
    .returning()
  if (!counted) {
    throw createError({ statusCode: 410, message: 'Срок ссылки вышел или скачивания закончились' })
  }
  const title = found.item.label ? `${found.item.name} (${found.item.label})` : found.item.name
  await useDb()
    .insert(orderHistory)
    .values({
      orderId: found.d.orderId,
      kind: 'download',
      note: `«${title}» скачан, ${counted.downloads} из ${counted.maxDownloads}`,
    })

  setResponseHeaders(event, {
    'content-type': found.file.mime,
    'content-length': info.size,
    'content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(found.file.filename)}`,
    'cache-control': 'private, no-store',
    'x-robots-tag': 'noindex',
  })
  return sendStream(event, createReadStream(full))
}

/** «Цифровая часть» в карточке заказа: по строке на цифровую покупку, выдана ли ссылка и что с ней */
export async function adminOrderDownloads(
  orderId: number,
  items: { id: number; name: string; label: string; kind: string; variantId: number | null }[],
): Promise<AdminOrderDownload[]> {
  const digital = items.filter((i) => i.kind === 'digital')
  if (!digital.length) return []
  const rows = await useDb()
    .select()
    .from(orderDownloads)
    .where(eq(orderDownloads.orderId, orderId))
  const files = await variantFiles(digital.map((i) => i.variantId).filter((x): x is number => !!x))
  return digital.map((i) => {
    const d = rows.find((r) => r.orderItemId === i.id)
    const file = d && files.find((f) => f.variantId === i.variantId && f.locale === d.fileLocale)
    return {
      itemId: i.id,
      name: i.name,
      label: i.label,
      issued: !!d,
      filename: file?.filename ?? null,
      fileLocale: (d?.fileLocale ?? null) as ContentLocale | null,
      downloads: d?.downloads ?? 0,
      maxDownloads: d?.maxDownloads ?? DOWNLOAD_MAX,
      expiresAt: d?.expiresAt.toISOString() ?? null,
      lastDownloadAt: d?.lastDownloadAt?.toISOString() ?? null,
      sentTo: d?.sentTo ?? null,
      sentAt: d?.createdAt.toISOString() ?? null,
    }
  })
}
