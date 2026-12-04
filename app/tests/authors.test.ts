// Авторы «Музея» (7.2): ссылки YouTube и проверка формы
import { describe, expect, it } from 'vitest'
import { authorInputSchema, youtubeId } from '../shared/authors'

describe('ссылка YouTube', () => {
  it('id из любой ссылки на ролик', () => {
    expect(youtubeId('https://youtu.be/DuGYR9oekkc')).toBe('DuGYR9oekkc')
    expect(youtubeId('https://www.youtube.com/watch?v=Qe0nLjbjo9k&t=10')).toBe('Qe0nLjbjo9k')
    expect(youtubeId('https://www.youtube-nocookie.com/embed/sim5hUBUmlc')).toBe('sim5hUBUmlc')
    expect(youtubeId('https://youtube.com/shorts/7jEjUtaAddQ')).toBe('7jEjUtaAddQ')
    expect(youtubeId('7jEjUtaAddQ')).toBe('7jEjUtaAddQ')
  })

  it('не ролик — null', () => {
    expect(youtubeId('https://vimeo.com/123')).toBeNull()
    expect(youtubeId('просто текст')).toBeNull()
    expect(youtubeId('https://www.youtube.com/@peetritoll')).toBeNull()
  })
})

describe('форма автора', () => {
  const texts = {
    name: 'Андрей Кириллов',
    role: '',
    summary: '',
    heroTitle: '',
    heroLead: '',
    aboutCrumb: '',
    aboutLead: '',
    about: '',
    quote: '',
    facts: [],
    seoTitle: '',
    seoDescription: '',
  }
  const base = {
    slug: 'kirillov',
    locales: ['ru'],
    photoId: null,
    legacyPhoto: null,
    texts: { ru: texts },
    blocks: [],
  }

  it('адрес — латиница, цифры и дефис', () => {
    expect(authorInputSchema.safeParse(base).success).toBe(true)
    expect(authorInputSchema.safeParse({ ...base, slug: 'galina-maljutina' }).success).toBe(true)
    expect(authorInputSchema.safeParse({ ...base, slug: 'Кириллов' }).success).toBe(false)
    expect(authorInputSchema.safeParse({ ...base, slug: 'a--b' }).success).toBe(false)
  })

  it('нужно имя хотя бы на одном языке; язык без своего перевода показать можно', () => {
    expect(
      authorInputSchema.safeParse({ ...base, texts: { ru: { ...texts, name: '' } } }).success,
    ).toBe(false)
    expect(authorInputSchema.safeParse({ ...base, locales: ['et', 'en', 'ru'] }).success).toBe(true)
  })

  it('запись YouTube — только id ролика', () => {
    const withRecord = (youtube: string | null) => ({
      ...base,
      blocks: [
        {
          kind: 'records',
          texts: {},
          coverId: null,
          legacyCover: null,
          coverCaption: {},
          youtube: null,
          items: [
            { imageId: null, legacyImage: null, youtube, productId: null, caption: { ru: 'x' } },
          ],
        },
      ],
    })
    expect(authorInputSchema.safeParse(withRecord('DuGYR9oekkc')).success).toBe(true)
    expect(authorInputSchema.safeParse(withRecord(null)).success).toBe(true)
    expect(authorInputSchema.safeParse(withRecord('https://youtu.be/x')).success).toBe(false)
  })
})
