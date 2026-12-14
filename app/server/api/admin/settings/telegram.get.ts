// Состояние Telegram для «Настроек сайта»: GET /api/admin/settings/telegram → { connected, title, inviteUrl }
// Бот и канал задаются на сервере (NUXT_TELEGRAM_*), в админке их не меняют — только видно, подключено ли.
// Название канала спрашиваем у Telegram (getChat); не ответил — показываем «подключён» без названия.
import { accessTo, allows } from '#shared/access'

export default defineEventHandler(async (event) => {
  const user = await requireAccess(event, 'settings', 'view')
  // Ссылка-приглашение — только тем, кто может менять настройки: по ней видны данные гостей
  const invite = useRuntimeConfig().telegram.inviteUrl
  const canEdit = allows(accessTo(user.role, user.permissions, 'settings'), 'edit')
  const inviteUrl = invite && canEdit ? invite : null
  if (!telegramConfigured()) return { connected: false, title: null, inviteUrl: null }
  return { connected: true, title: await telegramChatTitle(), inviteUrl }
})
