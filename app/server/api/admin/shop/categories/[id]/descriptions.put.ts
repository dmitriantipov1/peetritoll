// Описания категории на главной: PUT /api/admin/shop/categories/:id/descriptions { descriptions }
import { shopCategoryDescriptionsSchema } from '#shared/shop'

export default defineEventHandler(async (event) => {
  await requireAccess(event, 'products', 'edit')
  const { descriptions } = await readBodyWith(event, shopCategoryDescriptionsSchema)
  await updateShopCategoryDescriptions(idParam(event), descriptions)
  return { ok: true }
})
