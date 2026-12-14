// Новое письмо рассылки (черновик): POST /api/admin/newsletters { content } → { id }
import { newsletterInputSchema } from '#shared/newsletters'

export default defineEventHandler(async (event) => {
  const user = await requireAccess(event, 'newsletter', 'edit')
  const input = await readBodyWith(event, newsletterInputSchema)
  return { id: await createNewsletter(input, user.id) }
})
