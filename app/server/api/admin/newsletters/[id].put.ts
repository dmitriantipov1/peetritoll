// Сохранить черновик: PUT /api/admin/newsletters/:id { content }. Отправленное не правится — 409
import { newsletterInputSchema } from '#shared/newsletters'

export default defineEventHandler(async (event) => {
  const user = await requireAccess(event, 'newsletter', 'edit')
  const input = await readBodyWith(event, newsletterInputSchema)
  await updateNewsletter(idParam(event), input, user.id)
  return { ok: true }
})
