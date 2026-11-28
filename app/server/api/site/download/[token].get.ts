// Страница скачивания (7.4): GET /api/site/download/<ключ> → что за файл, сколько осталось.
// Скачиваний не тратит — открыть страницу может и почтовый сервис, проверяющий ссылки
export default defineEventHandler(async (event) => {
  const token = getRouterParam(event, 'token')
  if (!isDownloadToken(token)) return { state: 'missing' }
  setResponseHeader(event, 'x-robots-tag', 'noindex')
  return await loadDownload(token)
})
