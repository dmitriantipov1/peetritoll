// Скачать файл по ссылке (7.4): GET /api/site/download/<ключ>/file — кнопка «Скачать» на странице.
// Каждое скачивание тратит одно из пяти; срок вышел или скачивания кончились — 410
export default defineEventHandler(async (event) => {
  const token = getRouterParam(event, 'token')
  if (!isDownloadToken(token)) throw createError({ statusCode: 404, message: 'Ссылка не найдена' })
  return await serveDownload(event, token)
})
