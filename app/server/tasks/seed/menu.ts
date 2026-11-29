// Начальное наполнение основного меню из server/db/seed/menu.json
// (данные прототипа — см. поле _note в файле). Только в пустую базу: если категории уже есть,
// ничего не делает, чтобы не задвоить меню и не затереть правки из админки.
// Фото блюд (ссылки на старый сайт) скачиваются сразу и хранятся у нас; не скачалось — блюдо
// без фото, в отчёте видно какое. Фото добавят в админке.
//
// Запуск при работающем приложении:
//   docker compose exec app npx nuxi task run seed:menu
import { eq } from 'drizzle-orm'
import data from '../../db/seed/menu.json'
import {
  dietTags,
  dietTagTranslations,
  dishDietTags,
  dishDishLabels,
  dishes,
  dishLabels,
  dishLabelTranslations,
  dishPortions,
  dishPortionTranslations,
  dishTranslations,
  menuCategories,
  menuCategoryTranslations,
} from '../../db/schema'
import type { ContentLocale } from '#shared/locales'

type Localized<T> = Partial<Record<ContentLocale, T>>

interface SeedDish {
  ru: { name: string; description: string | null }
  photo: string | null
  diet: string[]
  labels: string[]
  portions: { priceCents: number; labels?: Localized<string> }[]
}

interface SeedMenu {
  dietTags: { key: string; names: Localized<string>; filterHidden?: boolean }[]
  labels: { key: string; names: Localized<string>; inFilter?: boolean }[]
  categories: { slug: string; names: Localized<string>; dishes: SeedDish[] }[]
}

/** { ru: 'Супы', et: 'Supid' } → строки для таблицы переводов */
function rows<T>(values: Localized<T> | undefined): [ContentLocale, T][] {
  return Object.entries(values ?? {}) as [ContentLocale, T][]
}

export default defineTask({
  meta: {
    name: 'seed:menu',
    description: 'Заполнить основное меню данными прототипа (только пустую базу)',
  },
  async run() {
    const menu = data as SeedMenu
    const db = useDb()
    if ((await db.select({ id: menuCategories.id }).from(menuCategories).limit(1)).length)
      return { result: 'Меню уже заполнено — ничего не делаю' }

    // Скачать до записи меню: долгие запросы не держат транзакцию. Если меню потом не запишется,
    // скачанные фото ни к чему не привязаны — их уберёт ночная уборка (media:cleanup)
    const photoIds = new Map<string, string>()
    const failed: string[] = []
    for (const dish of menu.categories.flatMap((c) => c.dishes)) {
      if (!dish.photo || photoIds.has(dish.photo)) continue
      try {
        photoIds.set(dish.photo, (await downloadImage(dish.photo)).id)
      } catch (e) {
        failed.push(`${dish.ru.name}: ${(e as { message?: string }).message ?? e} (${dish.photo})`)
      }
    }

    return await db.transaction(async (tx) => {
      const existing = await tx.select({ id: menuCategories.id }).from(menuCategories).limit(1)
      if (existing.length) return { result: 'Меню уже заполнено — ничего не делаю' }

      // Справочники отметок: что уже есть (например, «Новинка» из миграции 0004) — не трогаем
      const tagIds = new Map<string, number>()
      for (const [sort, tag] of menu.dietTags.entries()) {
        const [found] = await tx.select().from(dietTags).where(eq(dietTags.key, tag.key))
        if (found) {
          tagIds.set(tag.key, found.id)
          continue
        }
        const [row] = await tx
          .insert(dietTags)
          .values({ key: tag.key, sort, filterHidden: tag.filterHidden ?? false })
          .returning()
        tagIds.set(tag.key, row!.id)
        await tx
          .insert(dietTagTranslations)
          .values(rows(tag.names).map(([locale, name]) => ({ tagId: row!.id, locale, name })))
      }

      const labelIds = new Map<string, number>()
      for (const [sort, label] of menu.labels.entries()) {
        const [found] = await tx.select().from(dishLabels).where(eq(dishLabels.key, label.key))
        if (found) {
          labelIds.set(label.key, found.id)
          continue
        }
        const [row] = await tx
          .insert(dishLabels)
          .values({ key: label.key, sort, inFilter: label.inFilter ?? false })
          .returning()
        labelIds.set(label.key, row!.id)
        await tx
          .insert(dishLabelTranslations)
          .values(rows(label.names).map(([locale, name]) => ({ labelId: row!.id, locale, name })))
      }

      let dishCount = 0
      for (const [catSort, category] of menu.categories.entries()) {
        const [cat] = await tx
          .insert(menuCategories)
          .values({ slug: category.slug, sort: catSort })
          .returning()
        await tx
          .insert(menuCategoryTranslations)
          .values(
            rows(category.names).map(([locale, name]) => ({ categoryId: cat!.id, locale, name })),
          )

        for (const [sort, dish] of category.dishes.entries()) {
          const [row] = await tx
            .insert(dishes)
            .values({
              categoryId: cat!.id,
              sort,
              photoId: (dish.photo && photoIds.get(dish.photo)) || null,
            })
            .returning()
          await tx.insert(dishTranslations).values({ dishId: row!.id, locale: 'ru', ...dish.ru })

          for (const [portionSort, portion] of dish.portions.entries()) {
            const [p] = await tx
              .insert(dishPortions)
              .values({ dishId: row!.id, sort: portionSort, priceCents: portion.priceCents })
              .returning()
            const labels = rows(portion.labels)
            if (labels.length) {
              await tx
                .insert(dishPortionTranslations)
                .values(labels.map(([locale, label]) => ({ portionId: p!.id, locale, label })))
            }
          }

          const tags = dish.diet.map((key) => tagIds.get(key)).filter((id) => id !== undefined)
          if (tags.length) {
            await tx.insert(dishDietTags).values(tags.map((tagId) => ({ dishId: row!.id, tagId })))
          }
          const marks = dish.labels.map((key) => labelIds.get(key)).filter((id) => id !== undefined)
          if (marks.length) {
            await tx
              .insert(dishDishLabels)
              .values(marks.map((labelId) => ({ dishId: row!.id, labelId })))
          }
          dishCount++
        }
      }

      const lines = [
        `Меню заполнено: ${menu.categories.length} категорий, ${dishCount} блюд, ${menu.dietTags.length} отметок для гостей, ${menu.labels.length} отметок`,
        `Фото скачано: ${photoIds.size}`,
        ...failed.map((f) => `фото не скачалось — ${f}`),
      ]
      return { result: lines.join('\n') }
    })
  },
})
