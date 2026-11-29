// SEO (8.8): описание для поиска собирается из текста само
import { describe, expect, it } from 'vitest'
import {
  SEO_DESCRIPTION_MAX,
  autoDescription,
  pageTitle,
  plainText,
  productAutoDescription,
} from '../shared/seo'

describe('описание для поиска', () => {
  it('из HTML редактора — простой текст', () => {
    expect(plainText('<p>Суп&nbsp;и <b>горячее</b></p><p>каждый&#39;день &laquo;тут&raquo;</p>')).toBe(
      "Суп и горячее каждый'день «тут»",
    )
  })

  it('первое непустое: «Коротко», иначе текст', () => {
    expect(autoDescription('', null, '<p>Из текста</p>')).toBe('Из текста')
    expect(autoDescription('Коротко', '<p>Из текста</p>')).toBe('Коротко')
    expect(autoDescription('', '<p> </p>')).toBe('')
  })

  it('длинное обрезается по слову, с многоточием', () => {
    const long = 'слово '.repeat(60)
    const d = autoDescription(long)
    expect(d.length).toBeLessThanOrEqual(SEO_DESCRIPTION_MAX)
    expect(d.endsWith('слово…')).toBe(true)
  })

  it('заголовок — с названием сайта', () => {
    expect(pageTitle('Меню')).toBe('Меню — Tavern Peetri Toll')
    expect(pageTitle(' ')).toBe('Tavern Peetri Toll')
  })
})

describe('описание товара', () => {
  it('из описания, без него — название и строка под ним', () => {
    expect(productAutoDescription('Байки', '<p>Сборник рассказов</p>', 'Малютина · 2022')).toBe(
      'Сборник рассказов',
    )
    expect(productAutoDescription('Байки', '', 'Малютина · 2022')).toBe('Байки — Малютина · 2022')
    expect(productAutoDescription('Байки', null, null)).toBe('Байки')
  })
})
