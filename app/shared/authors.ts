// Авторы «Музея» (7.2, решение 04.12.2026): что хранится, что видит админка и проверка формы.
// Страница автора = «Об авторе» + блоки по порядку. Пустой блок на сайте не показывается.
// Общий файл: одна схема zod на сервер и форму.
import { z } from 'zod'
import { contentLocales, type ContentLocale } from './locales'
import type { Localized } from './menu'
import type { MediaImage } from './media'
import type { SiteSeo } from './seo'
import type { SiteShopCard } from './site-shop'

// ---------- Блоки ----------

export const authorBlockKinds = [
  'works',
  'shows',
  'records',
  'video',
  'books',
  'cards',
  'reviews',
  'text',
] as const
export type AuthorBlockKind = (typeof authorBlockKinds)[number]

/** Название и подсказка блока в админке */
export const authorBlockKindInfo: Record<AuthorBlockKind, { name: string; hint: string }> = {
  works: {
    name: 'Работы',
    hint: 'Картины по четыре в ряд, одного размера, с подписью под каждой; целиком — по нажатию',
  },
  shows: { name: 'Выставки', hint: 'Афиши, по четыре в ряд, крупно по нажатию' },
  records: {
    name: 'Записи',
    hint: 'Ссылки YouTube списком; текст — слева, список справа. Без ссылки — «запись скоро»',
  },
  video: { name: 'Видео', hint: 'Одно видео YouTube с заставкой рядом с текстом' },
  books: { name: 'Книги', hint: 'Товары магазина; на сайте — только те, что видны на этом языке' },
  cards: { name: 'Карточки', hint: 'Фото, заголовок и текст, по три в ряд — как новости' },
  reviews: { name: 'Отзывы', hint: 'Текст отзыва и подпись, по два в ряд' },
  text: { name: 'Свободный раздел', hint: 'Заголовок и текст в редакторе' },
}

/** У каких блоков элементы — фото, записи, книги, карточки или отзывы */
export const blockItemType: Record<
  AuthorBlockKind,
  'image' | 'record' | 'book' | 'card' | 'review' | null
> = {
  works: 'image',
  shows: 'image',
  records: 'record',
  video: null,
  books: 'book',
  cards: 'card',
  reviews: 'review',
  text: null,
}

/** Тексты раздела на одном языке */
export interface AuthorBlockTexts {
  /** Надзаголовок серым над названием */
  crumb?: string
  /** Название раздела: «Работы», «От правдивых баек до проникновенных стихов» */
  title?: string
  /** Заголовок над текстом */
  lead?: string
  /** Текст раздела (редактор) */
  text?: string
  /** Записи: заголовок над списком — «Послушать отрывок» */
  listTitle?: string
}

/** «Кто — Художник, график» */
export interface AuthorFact {
  label: string
  value: string
}

/** «Об авторе» на одном языке */
export interface AuthorTexts {
  name: string
  role: string
  summary: string
  heroTitle: string
  heroLead: string
  aboutCrumb: string
  aboutLead: string
  about: string
  quote: string
  facts: AuthorFact[]
  seoTitle: string
  seoDescription: string
}

// ---------- Админка ----------

export interface AdminAuthorItem {
  image: MediaImage | null
  legacyImage: string | null
  youtube: string | null
  productId: number | null
  caption: Localized<string>
  /** Текст карточки или отзыва; у картины — описание для окна с фото */
  body: Localized<string>
}

export interface AdminAuthorBlock {
  kind: AuthorBlockKind
  texts: Localized<AuthorBlockTexts>
  cover: MediaImage | null
  legacyCover: string | null
  coverCaption: Localized<string>
  youtube: string | null
  items: AdminAuthorItem[]
}

export interface AdminAuthor {
  id: number
  slug: string
  locales: ContentLocale[]
  photo: MediaImage | null
  legacyPhoto: string | null
  texts: Localized<AuthorTexts>
  blocks: AdminAuthorBlock[]
}

/** Книга для выбора в блоке «Книги»: товар магазина */
export interface AuthorBookOption {
  id: number
  name: string
}

/** Имя по-русски, иначе на любом языке, что есть (админка) */
export function authorNameRu(texts: Localized<AuthorTexts>): string {
  return texts.ru?.name || texts.et?.name || texts.en?.name || ''
}

// ---------- YouTube ----------

/**
 * id ролика из того, что вставили: ссылки youtu.be/<id>, youtube.com/watch?v=<id>,
 * /embed/<id>, /shorts/<id> или сам id. Не ролик — null
 */
export function youtubeId(value: string): string | null {
  const v = value.trim()
  if (/^[\w-]{11}$/.test(v)) return v
  try {
    const url = new URL(v)
    const host = url.hostname.replace(/^(www|m)\./, '')
    if (host === 'youtu.be') return youtubeId(url.pathname.slice(1))
    if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      const id =
        url.searchParams.get('v') ?? url.pathname.match(/^\/(?:embed|shorts)\/([\w-]+)/)?.[1]
      return id && /^[\w-]{11}$/.test(id) ? id : null
    }
  } catch {
    // не адрес
  }
  return null
}

// ---------- Проверка ----------

const str = (max: number) => z.string().trim().max(max)
const localized = <T extends z.ZodType>(value: T) => z.partialRecord(z.enum(contentLocales), value)
const media = z.uuid().nullable()
const legacy = z
  .string()
  .regex(/^\/images\/[\w.-]+$/)
  .nullable()
const youtube = z
  .string()
  .regex(/^[\w-]{11}$/, 'Ссылка на YouTube не распознана')
  .nullable()

export const authorTextsSchema = z.object({
  name: str(120),
  role: str(160),
  summary: str(600),
  heroTitle: str(120),
  heroLead: str(200),
  aboutCrumb: str(100),
  aboutLead: str(200),
  about: str(20000),
  quote: str(300),
  facts: z.array(z.object({ label: str(60), value: str(300) })).max(12),
  seoTitle: str(70),
  seoDescription: str(160),
})

const blockTextsSchema = z.object({
  crumb: str(100).optional(),
  title: str(150).optional(),
  lead: str(200).optional(),
  text: str(20000).optional(),
  listTitle: str(100).optional(),
})

export const authorItemSchema = z.object({
  imageId: media,
  legacyImage: legacy,
  youtube,
  productId: z.number().int().positive().nullable(),
  caption: localized(str(300)),
  body: localized(str(2000)).default({}),
})

export const authorBlockSchema = z.object({
  kind: z.enum(authorBlockKinds),
  texts: localized(blockTextsSchema),
  coverId: media,
  legacyCover: legacy,
  coverCaption: localized(str(200)),
  youtube,
  items: z.array(authorItemSchema).max(60),
})

export const authorInputSchema = z
  .object({
    slug: z
      .string()
      .trim()
      .regex(
        /^[a-z0-9]+(-[a-z0-9]+)*$/,
        'Адрес — латиница, цифры и дефис: kirillov, galina-maljutina',
      )
      .max(60),
    locales: z.array(z.enum(contentLocales)).max(contentLocales.length),
    photoId: media,
    legacyPhoto: legacy,
    texts: localized(authorTextsSchema),
    blocks: z.array(authorBlockSchema).max(20),
  })
  .refine((a) => Object.values(a.texts).some((t) => t?.name), {
    message: 'Нужно имя хотя бы на одном языке',
    path: ['texts'],
  })
export type AuthorInput = z.infer<typeof authorInputSchema>

// ---------- Сайт ----------

/** Карточка автора в «Музее»: тексты уже на языке страницы (иначе эстонский, иначе любой) */
export interface SiteAuthorCard {
  slug: string
  name: string
  role: string
  photo: MediaImage | null
  legacyPhoto: string | null
}

export interface SiteAuthorItem {
  image: MediaImage | null
  legacyImage: string | null
  youtube: string | null
  caption: string
  /** Текст карточки или отзыва; у картины — описание для окна с фото */
  body: string
}

/** Раздел страницы на языке страницы. Пустые разделы сервер не отдаёт */
export interface SiteAuthorBlock {
  kind: AuthorBlockKind
  crumb: string
  title: string
  lead: string
  /** HTML из редактора, уже очищенный при сохранении */
  text: string
  listTitle: string
  cover: MediaImage | null
  legacyCover: string | null
  coverCaption: string
  youtube: string | null
  items: SiteAuthorItem[]
  /** Книги — карточки магазина, только те, что в продаже на этом языке */
  books: SiteShopCard[]
}

export interface SiteAuthor extends SiteAuthorCard {
  summary: string
  heroTitle: string
  heroLead: string
  aboutCrumb: string
  aboutLead: string
  about: string
  quote: string
  facts: AuthorFact[]
  seo: SiteSeo
  blocks: SiteAuthorBlock[]
  /** На каких языках страница есть — для переключателя языков */
  locales: ContentLocale[]
}

/** Текст на языке страницы из jsonb по языкам: свой, иначе эстонский, иначе любой */
export function pickLocalized<T>(values: Localized<T>, locale: ContentLocale): T | undefined {
  return values[locale] ?? values.et ?? Object.values(values).find((v) => v !== undefined)
}

/** Раздел пустой — на сайте его нет */
export function isEmptyBlock(b: SiteAuthorBlock): boolean {
  switch (b.kind) {
    case 'works':
    case 'shows':
    case 'records':
    case 'cards':
    case 'reviews':
      return !b.items.length
    case 'books':
      return !b.books.length
    case 'video':
      return !b.youtube
    case 'text':
      return !b.text && !b.lead
  }
}
