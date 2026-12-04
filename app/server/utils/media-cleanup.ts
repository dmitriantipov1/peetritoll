// Уборка загруженных картинок: те, что ни к чему не привязаны (загрузили и передумали, закрыли
// карточку, не сохранив), удаляются вместе с файлами. Только старше суток — чтобы не задеть
// картинку в форме, которую ещё заполняют. На диске — и папки без записи в базе (оборвалась
// загрузка). Запускается сама каждую ночь (media:cleanup). Доступно в серверном коде без импорта.
import { readdir, rm, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { eq, isNotNull, like } from 'drizzle-orm'
import {
  authorBlockItems,
  authorBlocks,
  authors,
  authorTranslations,
  dishes,
  galleryPhotos,
  materials,
  materialTranslations,
  media,
  productPhotos,
  settings,
  tours,
} from '../db/schema'
import { MEDIA_FOLDER, mediaFoldersInHtml } from '#shared/media'

const DAY_MS = 24 * 60 * 60 * 1000

/**
 * Где картинка может быть привязана. Новое место, где хранится ссылка на media, — добавить сюда,
 * иначе уборка сочтёт картинку лишней и удалит.
 */
export async function usedMedia() {
  const db = useDb()
  const [
    dishRows,
    galleryRows,
    materialRows,
    productRows,
    tourRows,
    eventsRow,
    bodies,
    authorRows,
    coverRows,
    itemRows,
    aboutRows,
  ] = await Promise.all([
    db.select({ id: dishes.photoId }).from(dishes).where(isNotNull(dishes.photoId)),
    db.select({ id: galleryPhotos.mediaId }).from(galleryPhotos),
    db.select({ id: materials.coverId }).from(materials).where(isNotNull(materials.coverId)),
    db.select({ id: productPhotos.mediaId }).from(productPhotos),
    db.select({ id: tours.photoId }).from(tours).where(isNotNull(tours.photoId)),
    // Афиша по умолчанию — в настройках «Мероприятия» (5.2)
    db.select({ value: settings.value }).from(settings).where(eq(settings.key, 'events')),
    // Картинки, вставленные в текст материала
    db
      .select({ body: materialTranslations.body })
      .from(materialTranslations)
      .where(like(materialTranslations.body, '%/uploads/%')),
    // Авторы «Музея» (7.2): портрет, обложка над записями, картины и афиши, картинки в рассказе
    db.select({ id: authors.photoId }).from(authors).where(isNotNull(authors.photoId)),
    db
      .select({ id: authorBlocks.coverId })
      .from(authorBlocks)
      .where(isNotNull(authorBlocks.coverId)),
    db
      .select({ id: authorBlockItems.mediaId })
      .from(authorBlockItems)
      .where(isNotNull(authorBlockItems.mediaId)),
    db
      .select({ body: authorTranslations.about })
      .from(authorTranslations)
      .where(like(authorTranslations.about, '%/uploads/%')),
  ])
  const ids = new Set(
    [
      ...dishRows,
      ...galleryRows,
      ...materialRows,
      ...productRows,
      ...tourRows,
      ...authorRows,
      ...coverRows,
      ...itemRows,
    ].map((r) => r.id!),
  )
  const poster = (eventsRow[0]?.value as { defaultPosterId?: string | null } | undefined)
    ?.defaultPosterId
  if (poster) ids.add(poster)
  const folders = new Set([...bodies, ...aboutRows].flatMap((b) => mediaFoldersInHtml(b.body)))
  return { ids, folders }
}

export interface MediaCleanupReport {
  /** Записи в базе без привязки — удалены (или удалились бы при dryRun) */
  removed: string[]
  /** Папки на диске без записи в базе */
  strayFolders: string[]
}

export async function cleanupMedia({ dryRun = false, now = new Date() } = {}) {
  const db = useDb()
  const cutoff = new Date(now.getTime() - DAY_MS)
  const used = await usedMedia()
  const rows = await db
    .select({ id: media.id, folder: media.folder, createdAt: media.createdAt })
    .from(media)
  const orphans = rows.filter(
    (m) => !used.ids.has(m.id) && !used.folders.has(m.folder) && m.createdAt < cutoff,
  )

  const root = uploadsDir()
  const report: MediaCleanupReport = { removed: [], strayFolders: [] }
  for (const m of orphans) {
    report.removed.push(m.folder)
    if (dryRun) continue
    await db.delete(media).where(eq(media.id, m.id))
    // Запись удалена, а папка не удалилась — её подберёт следующий проход как «без записи»
    if (MEDIA_FOLDER.test(m.folder))
      await rm(join(root, m.folder), { recursive: true, force: true })
  }

  // Папки на диске без записи в базе: 2026/11/<uuid>
  const known = new Set(rows.map((r) => r.folder))
  for (const folder of await diskFolders(root)) {
    if (known.has(folder)) continue
    const { mtime } = await stat(join(root, folder))
    if (mtime >= cutoff) continue
    report.strayFolders.push(folder)
    if (!dryRun) await rm(join(root, folder), { recursive: true, force: true })
  }
  return report
}

/** Все папки картинок в хранилище: год / месяц / uuid */
async function diskFolders(root: string): Promise<string[]> {
  const dirs = async (path: string) =>
    (await readdir(path, { withFileTypes: true }).catch(() => []))
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
  const out: string[] = []
  for (const year of await dirs(root)) {
    for (const month of await dirs(join(root, year))) {
      for (const id of await dirs(join(root, year, month))) {
        const folder = `${year}/${month}/${id}`
        if (MEDIA_FOLDER.test(folder)) out.push(folder)
      }
    }
  }
  return out
}
