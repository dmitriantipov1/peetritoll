// Отписка от рассылки: POST /api/site/unsubscribe → { result }.
// Два пути с одним ключом лида: кнопка на странице /unsubscribe?key=… ({ key } в теле) и
// «в один клик» из почтовой программы по заголовку List-Unsubscribe (ключ в адресе, тело —
// «List-Unsubscribe=One-Click», RFC 8058). Только POST: сканеры писем открывают ссылки сами.
// Ограничения частоты нет: ключ — uuid, его не подобрать, а «в один клик» приходит с серверов
// почтовых сервисов — общий адрес у тысяч людей, лимит по адресу отписывал бы не всех.
import { unsubscribeSchema } from '#shared/subscriptions'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const body = typeof query.key === 'string' ? null : await readBody(event).catch(() => null)
  const { key } = validateWith(unsubscribeSchema)({ key: query.key ?? body?.key })
  return { result: await unsubscribe(key) }
})
