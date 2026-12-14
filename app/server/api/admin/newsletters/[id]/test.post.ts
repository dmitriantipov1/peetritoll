// Пробное письмо себе: POST /api/admin/newsletters/:id/test { locale } — на почту того, кто вошёл.
// Письмо берётся из сохранённого черновика: сначала сохранить, потом пробовать
import { newsletterTestSchema } from '#shared/newsletters'

export default defineEventHandler(async (event) => {
  const user = await requireAccess(event, 'newsletter', 'edit')
  const { locale } = await readBodyWith(event, newsletterTestSchema)
  await sendNewsletterTest(idParam(event), locale, user.email)
  return { to: user.email }
})
