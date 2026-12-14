// Авторы «Музея» (7.2, решение 04.12.2026): список для админки, сохранение целиком (автор, тексты,
// блоки и их элементы), удаление и книги для блока «Книги». Доступно в серверном коде без импорта.
// Сохранение заменяет блоки и элементы: ссылок на них снаружи нет.
import { and, arrayContains, asc, eq, inArray, max, ne } from 'drizzle-orm'
import {
  authorBlockItems,
  authorBlocks,
  authors,
  authorTranslations,
  media,
  products,
  productTranslations,
} from '../db/schema'
import {
  authorBlockKindInfo,
  blockItemType,
  isEmptyBlock,
  pickLocalized,
  type AdminAuthor,
  type AdminAuthorBlock,
  type AuthorBookOption,
  type AuthorInput,
  type AuthorTexts,
  type SiteAuthor,
  type SiteAuthorBlock,
  type SiteAuthorCard,
} from '#shared/authors'
import { autoDescription } from '#shared/seo'
import type { Localized } from '#shared/menu'
import { contentLocales, pickTranslation, type ContentLocale } from '#shared/locales'
import { toMediaImage, type MediaImage } from '#shared/media'

type Db = ReturnType<typeof useDb>

/** Картины «Работ» на сайте — не крупнее 1200 px (решение 08.12.2026, 7.2): версию 1600 не отдаём */
function capWorks(image: MediaImage): MediaImage {
  const srcset = image.srcset
    .split(', ')
    .filter((s) => Number(s.split(' ').pop()?.replace('w', '')) <= 1200)
    .join(', ')
  return { ...image, srcset }
}
type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]

async function findAll(db: Db | Tx = useDb()) {
  return await db.query.authors.findMany({
    orderBy: [asc(authors.sort), asc(authors.id)],
    with: {
      translations: true,
      photo: true,
      blocks: {
        orderBy: [asc(authorBlocks.sort), asc(authorBlocks.id)],
        with: {
          cover: true,
          items: {
            orderBy: [asc(authorBlockItems.sort), asc(authorBlockItems.id)],
            with: { media: true },
          },
        },
      },
    },
  })
}
type AuthorFull = Awaited<ReturnType<typeof findAll>>[number]

function toAdmin(row: AuthorFull): AdminAuthor {
  const texts: Localized<AuthorTexts> = {}
  for (const t of row.translations) {
    texts[t.locale] = {
      name: t.name,
      role: t.role,
      summary: t.summary,
      heroTitle: t.heroTitle,
      heroLead: t.heroLead,
      aboutCrumb: t.aboutCrumb,
      aboutLead: t.aboutLead,
      about: t.about,
      quote: t.quote,
      facts: t.facts,
      seoTitle: t.seoTitle ?? '',
      seoDescription: t.seoDescription ?? '',
    }
  }
  return {
    id: row.id,
    slug: row.slug,
    locales: contentLocales.filter((l) => row.locales.includes(l)),
    photo: row.photo ? toMediaImage(row.photo) : null,
    legacyPhoto: row.legacyPhoto,
    texts,
    blocks: row.blocks.map((b): AdminAuthorBlock => ({
      kind: b.kind,
      texts: b.texts,
      cover: b.cover ? toMediaImage(b.cover) : null,
      legacyCover: b.legacyCover,
      coverCaption: b.coverCaption,
      youtube: b.youtube,
      items: b.items.map((i) => ({
        image: i.media ? toMediaImage(i.media) : null,
        legacyImage: i.legacyImage,
        youtube: i.youtube,
        productId: i.productId,
        caption: i.caption,
        body: i.body,
      })),
    })),
  }
}

export async function loadAuthors(): Promise<AdminAuthor[]> {
  return (await findAll()).map(toAdmin)
}

/** Книги для блока «Книги»: все товары магазина, название по-русски (иначе любое) */
export async function loadAuthorBookOptions(): Promise<AuthorBookOption[]> {
  const rows = await useDb()
    .select({ id: products.id, locale: productTranslations.locale, name: productTranslations.name })
    .from(products)
    .innerJoin(productTranslations, eq(productTranslations.productId, products.id))
  const byId = new Map<number, Partial<Record<ContentLocale, string>>>()
  for (const r of rows) byId.set(r.id, { ...byId.get(r.id), [r.locale]: r.name })
  return [...byId]
    .map(([id, n]) => ({ id, name: n.ru || n.et || n.en || `Товар ${id}` }))
    .sort((a, b) => a.name.localeCompare(b.name, 'ru'))
}

const bad = (message: string): never => {
  throw createError({ statusCode: 400, message })
}

/** Все фото и книги, на которые ссылается форма, должны существовать */
async function checkRefs(tx: Tx, input: AuthorInput) {
  const mediaIds = new Set<string>()
  const productIds = new Set<number>()
  if (input.photoId) mediaIds.add(input.photoId)
  for (const b of input.blocks) {
    if (b.coverId) mediaIds.add(b.coverId)
    for (const i of b.items) {
      if (i.imageId) mediaIds.add(i.imageId)
      if (i.productId) productIds.add(i.productId)
    }
  }
  if (mediaIds.size) {
    const found = await tx
      .select({ id: media.id })
      .from(media)
      .where(inArray(media.id, [...mediaIds]))
    if (found.length !== mediaIds.size) bad('Фото не найдено — загрузите заново')
  }
  if (productIds.size) {
    const found = await tx
      .select({ id: products.id })
      .from(products)
      .where(inArray(products.id, [...productIds]))
    if (found.length !== productIds.size) bad('Книга не найдена — выберите заново')
  }
}

async function replaceContent(tx: Tx, id: number, input: AuthorInput) {
  await tx.delete(authorTranslations).where(eq(authorTranslations.authorId, id))
  // Язык без имени не сохраняем — автора без имени гостю не показать
  const rows = Object.entries(input.texts)
    .filter(([, t]) => t?.name)
    .map(([l, t]) => ({
      authorId: id,
      locale: l as ContentLocale,
      ...t!,
      // Рассказ — HTML из редактора: тот же белый список, что у материалов
      about: cleanRichText(t!.about),
      facts: t!.facts.filter((f) => f.label && f.value),
      seoTitle: t!.seoTitle || null,
      seoDescription: t!.seoDescription || null,
    }))
  if (rows.length) await tx.insert(authorTranslations).values(rows)

  await tx.delete(authorBlocks).where(eq(authorBlocks.authorId, id))
  for (const [sort, b] of input.blocks.entries()) {
    const [block] = await tx
      .insert(authorBlocks)
      .values({
        authorId: id,
        sort,
        kind: b.kind,
        texts: Object.fromEntries(
          Object.entries(b.texts).map(([l, t]) => [
            l,
            { ...t, text: t?.text ? cleanRichText(t.text) : '' },
          ]),
        ),
        coverId: b.kind === 'records' ? b.coverId : null,
        legacyCover: b.kind === 'records' && !b.coverId ? b.legacyCover : null,
        coverCaption: b.kind === 'records' ? b.coverCaption : {},
        youtube: b.kind === 'video' ? b.youtube : null,
      })
      .returning({ id: authorBlocks.id })
    // Только элементы, подходящие блоку: фото — у работ, выставок и карточек, записи — у записей,
    // книги — у книг; отзыв — с текстом
    const type = blockItemType[b.kind]
    const filled = (v: Localized<string>) => Object.values(v).some(Boolean)
    const items = b.items.filter((i) =>
      type === 'image'
        ? i.imageId || i.legacyImage
        : type === 'record'
          ? filled(i.caption)
          : type === 'book'
            ? i.productId
            : type === 'card'
              ? i.imageId || i.legacyImage || filled(i.caption) || filled(i.body)
              : type === 'review'
                ? filled(i.body)
                : false,
    )
    const withImage = type === 'image' || type === 'card'
    if (items.length) {
      await tx.insert(authorBlockItems).values(
        items.map((i, n) => ({
          blockId: block!.id,
          sort: n,
          mediaId: withImage ? i.imageId : null,
          legacyImage: withImage && !i.imageId ? i.legacyImage : null,
          youtube: type === 'record' ? i.youtube : null,
          productId: type === 'book' ? i.productId : null,
          caption: type === 'book' ? {} : i.caption,
          // Текст — у карточек и отзывов, у картин — описание для окна
          body: type === 'card' || type === 'review' || b.kind === 'works' ? i.body : {},
        })),
      )
    }
  }
}

/** Создать (id = null) или сохранить автора целиком. Новый — в конец списка. Возвращает id */
export async function saveAuthor(id: number | null, input: AuthorInput, userId: number | null) {
  return await useDb().transaction(async (tx) => {
    await checkRefs(tx, input)
    const [taken] = await tx
      .select({ id: authors.id })
      .from(authors)
      .where(
        id === null
          ? eq(authors.slug, input.slug)
          : and(eq(authors.slug, input.slug), ne(authors.id, id)),
      )
    if (taken) {
      throw createError({
        statusCode: 409,
        message: `Адрес /authors/${input.slug} уже занят другим автором`,
      })
    }
    const fields = {
      slug: input.slug,
      locales: contentLocales.filter((l) => input.locales.includes(l)),
      photoId: input.photoId,
      // Загрузили новый портрет — старая картинка больше не нужна
      legacyPhoto: input.photoId ? null : input.legacyPhoto,
      updatedBy: userId,
    }
    let authorId = id
    if (authorId === null) {
      const [last] = await tx.select({ value: max(authors.sort) }).from(authors)
      const [row] = await tx
        .insert(authors)
        .values({ ...fields, sort: (last?.value ?? -1) + 1 })
        .returning({ id: authors.id })
      authorId = row!.id
    } else {
      const [row] = await tx
        .update(authors)
        .set(fields)
        .where(eq(authors.id, authorId))
        .returning({ id: authors.id })
      if (!row) throw createError({ statusCode: 404, message: 'Автор не найден' })
    }
    await replaceContent(tx, authorId, input)
    return authorId
  })
}

export async function deleteAuthor(id: number) {
  const [row] = await useDb()
    .delete(authors)
    .where(eq(authors.id, id))
    .returning({ id: authors.id })
  if (!row) throw createError({ statusCode: 404, message: 'Автор не найден' })
}

// ---------- Сайт ----------

/** Раздел «Музей» показывается на этом языке */
async function museumShown(locale: ContentLocale) {
  const { museum } = await readSections()
  return museum.enabled && museum.locales[locale]
}

/** Авторы для «Музея» в порядке из админки — только включённые на этом языке */
export async function loadSiteAuthors(locale: ContentLocale): Promise<SiteAuthorCard[]> {
  if (!(await museumShown(locale))) return []
  const rows = await useDb().query.authors.findMany({
    where: arrayContains(authors.locales, [locale]),
    orderBy: [asc(authors.sort), asc(authors.id)],
    with: { translations: true, photo: true },
  })
  return rows.flatMap((a) => {
    const t = pickTranslation(a.translations, locale)
    if (!t) return []
    return [
      {
        slug: a.slug,
        name: t.name,
        role: t.role,
        photo: a.photo ? toMediaImage(a.photo) : null,
        legacyPhoto: a.photo ? null : a.legacyPhoto,
      },
    ]
  })
}

/** Страница автора на языке; нет автора, выключен на языке или «Музей» скрыт — null */
export async function loadSiteAuthor(
  slug: string,
  locale: ContentLocale,
): Promise<SiteAuthor | null> {
  if (!(await museumShown(locale))) return null
  const [row] = (await findAll()).filter((a) => a.slug === slug)
  if (!row || !row.locales.includes(locale)) return null
  const t = pickTranslation(row.translations, locale)
  if (!t) return null

  const productIds = row.blocks.flatMap((b) =>
    b.kind === 'books' ? b.items.flatMap((i) => (i.productId ? [i.productId] : [])) : [],
  )
  const cards = await loadSiteShopCards(locale, [...new Set(productIds)])
  const cardById = new Map(cards.map((c) => [c.id, c]))

  const blocks = row.blocks
    .map((b): SiteAuthorBlock => {
      const bt = pickLocalized(b.texts, locale) ?? {}
      return {
        kind: b.kind,
        crumb: bt.crumb ?? '',
        title: bt.title || authorBlockKindInfo[b.kind].name,
        lead: bt.lead ?? '',
        text: bt.text ?? '',
        listTitle: bt.listTitle ?? '',
        cover: b.cover ? toMediaImage(b.cover) : null,
        legacyCover: b.cover ? null : b.legacyCover,
        coverCaption: pickLocalized(b.coverCaption, locale) ?? '',
        youtube: b.youtube,
        items:
          b.kind === 'books'
            ? []
            : b.items.map((i) => ({
                image: i.media
                  ? b.kind === 'works'
                    ? capWorks(toMediaImage(i.media))
                    : toMediaImage(i.media)
                  : null,
                legacyImage: i.media ? null : i.legacyImage,
                youtube: i.youtube,
                caption: pickLocalized(i.caption, locale) ?? '',
                body: pickLocalized(i.body, locale) ?? '',
              })),
        books:
          b.kind === 'books'
            ? b.items.flatMap((i) => {
                const card = i.productId ? cardById.get(i.productId) : undefined
                return card ? [card] : []
              })
            : [],
      }
    })
    .filter((b) => !isEmptyBlock(b))

  return {
    slug: row.slug,
    name: t.name,
    role: t.role,
    photo: row.photo ? toMediaImage(row.photo) : null,
    legacyPhoto: row.photo ? null : row.legacyPhoto,
    summary: t.summary,
    heroTitle: t.heroTitle,
    heroLead: t.heroLead,
    aboutCrumb: t.aboutCrumb,
    aboutLead: t.aboutLead,
    about: t.about,
    quote: t.quote,
    facts: t.facts,
    seo: {
      title: t.seoTitle || null,
      description: t.seoDescription || autoDescription(t.summary, t.about),
    },
    blocks,
    locales: contentLocales.filter((l) => row.locales.includes(l)),
  }
}
