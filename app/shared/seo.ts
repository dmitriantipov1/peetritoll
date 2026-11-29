// Заголовок и описание для поисковиков (8.8). Общий для сервера и браузера: сайт собирает их сам,
// а форма в админке показывает серым, что соберётся, если поле оставить пустым.
import { z } from 'zod'

/** Длиннее Google обычно обрезает в выдаче */
export const SEO_TITLE_MAX = 70
export const SEO_DESCRIPTION_MAX = 160

/** Приписка к заголовку страницы */
export const SITE_NAME = 'Tavern Peetri Toll'

/** «Ужин в таверне — Tavern Peetri Toll» */
export function pageTitle(title: string): string {
  const t = title.trim()
  return t ? `${t} — ${SITE_NAME}` : SITE_NAME
}

const entities: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  '#39': "'",
  apos: "'",
  nbsp: ' ',
  laquo: '«',
  raquo: '»',
  mdash: '—',
  ndash: '–',
  hellip: '…',
}

/** Текст из HTML редактора: без тегов, пробелы схлопнуты */
export function plainText(html: string): string {
  return html
    .replace(/<(br|\/p|\/li|\/h[1-6]|\/blockquote)\b[^>]*>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&(#?\w+);/g, (m, e: string) => entities[e.toLowerCase()] ?? m)
    .replace(/\s+/g, ' ')
    .trim()
}

/** Обрезать по слову, с многоточием */
export function clip(text: string, max = SEO_DESCRIPTION_MAX): string {
  if (text.length <= max) return text
  const cut = text.slice(0, max - 1)
  const space = cut.lastIndexOf(' ')
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,.;:—–-]+$/, '')}…`
}

/** Описание само: первое непустое из списка (простой текст или HTML), обрезанное до 160 знаков */
export function autoDescription(...sources: (string | null | undefined)[]): string {
  for (const s of sources) {
    const text = plainText(s ?? '')
    if (text) return clip(text)
  }
  return ''
}

/** Описание товара само: из описания, а без него — «Название — строка под названием» */
export function productAutoDescription(
  name: string,
  description: string | null | undefined,
  lead: string | null | undefined,
): string {
  return autoDescription(description, [name.trim(), lead?.trim()].filter(Boolean).join(' — '))
}

/** Что отдаёт сервер странице: готовые заголовок (null — собрать из названия) и описание */
export interface SiteSeo {
  title: string | null
  description: string
}

/** Поля формы в админке: пусто — сайт соберёт сам */
export const seoFieldsSchema = {
  seoTitle: z
    .string()
    .trim()
    .max(SEO_TITLE_MAX, `Заголовок для поиска — не длиннее ${SEO_TITLE_MAX} знаков`)
    .default(''),
  seoDescription: z
    .string()
    .trim()
    .max(SEO_DESCRIPTION_MAX, `Описание для поиска — не длиннее ${SEO_DESCRIPTION_MAX} знаков`)
    .default(''),
}
