// Удалить загруженные картинки, ни к чему не привязанные дольше суток (server/utils/media-cleanup.ts).
// Запускается сама каждую ночь в 04:00 (nitro.scheduledTasks в nuxt.config.ts). Вручную:
//   docker compose exec app npx nuxi task run media:cleanup
// Только посмотреть, что удалится:
//   docker compose exec app npx nuxi task run media:cleanup --payload '{"dryRun":true}'
export default defineTask({
  meta: {
    name: 'media:cleanup',
    description: 'Удалить загруженные картинки, ни к чему не привязанные дольше суток',
  },
  async run({ payload }) {
    const dryRun = payload?.dryRun === true
    const { removed, strayFolders } = await cleanupMedia({ dryRun })
    const verb = dryRun ? 'удалилось бы' : 'удалено'
    const lines = [
      `Картинок без привязки ${verb}: ${removed.length}`,
      ...removed.map((f) => `  ${f}`),
      `Папок на диске без записи ${verb}: ${strayFolders.length}`,
      ...strayFolders.map((f) => `  ${f}`),
    ]
    return { result: lines.join('\n') }
  },
})
