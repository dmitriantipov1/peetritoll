// Просмотр письма как оно придёт: POST /api/admin/newsletters/preview { locale, content } → { subject, html }.
// Берёт текст прямо из формы, без сохранения
import { z } from 'zod'
import { contentLocales } from '#shared/locales'

const previewSchema = z.object({
  locale: z.enum(contentLocales),
  content: z.object({
    subject: z.string().trim().max(150),
    body: z.string().trim().max(10000),
    buttonLabel: z.string().trim().max(40).default(''),
    buttonUrl: z.string().trim().max(500).default(''),
  }),
})

export default defineEventHandler(async (event) => {
  await requireAccess(event, 'newsletter', 'view')
  const { locale, content } = await readBodyWith(event, previewSchema)
  return await newsletterPreview(content, locale)
})
