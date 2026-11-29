// SEO, слой 2 (8.8): карта сайта и разметка schema.org
import { describe, expect, it } from 'vitest'
import { sitemapXml } from '../shared/sitemap'
import { jsonLdText, openingHours, tallinnDateTime } from '../shared/schema-org'

describe('карта сайта', () => {
  const base = 'https://peetritoll.ee'

  it('каждый язык — свой адрес, со ссылками на все версии и x-default', () => {
    const xml = sitemapXml([{ paths: { et: '/et/menu', ru: '/ru/menu' } }], base)
    expect(xml.match(/<url>/g)).toHaveLength(2)
    expect(xml).toContain('<loc>https://peetritoll.ee/ru/menu</loc>')
    expect(xml).toContain('hreflang="ru" href="https://peetritoll.ee/ru/menu"')
    expect(xml).toContain('hreflang="x-default" href="https://peetritoll.ee/et/menu"')
  })

  it('у главной x-default — корень', () => {
    const xml = sitemapXml([{ paths: { et: '/et', en: '/en' }, xDefault: '/' }], base)
    expect(xml).toContain('hreflang="x-default" href="https://peetritoll.ee/"')
  })

  it('один язык — без ссылок на версии; кириллица кодируется; дата правки — день', () => {
    const xml = sitemapXml(
      [{ paths: { ru: '/ru/news/меню' }, lastmod: '2026-11-29T20:00:00.000Z' }],
      base,
    )
    expect(xml).not.toContain('hreflang')
    expect(xml).toContain('/ru/news/%D0%BC%D0%B5%D0%BD%D1%8E</loc>')
    expect(xml).toContain('<lastmod>2026-11-29</lastmod>')
  })

  it('страница, которой нет ни на одном языке, не попадает', () => {
    expect(sitemapXml([{ paths: {} }], base)).not.toContain('<url>')
  })
})

describe('разметка schema.org', () => {
  it('часы работы: одинаковые дни — вместе, выходной не пишем', () => {
    const day = (open: boolean, from = '11:00', to = '18:00') => ({ open, from, to })
    expect(
      openingHours([
        day(false),
        day(true),
        day(true),
        day(true),
        day(true, '11:00', '19:00'),
        day(false),
        day(false),
      ]),
    ).toEqual([
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: ['Tuesday', 'Wednesday', 'Thursday'],
        opens: '11:00',
        closes: '18:00',
      },
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: ['Friday'],
        opens: '11:00',
        closes: '19:00',
      },
    ])
  })

  it('время мероприятия — со смещением Таллина: зимой +2, летом +3', () => {
    expect(tallinnDateTime('2026-11-28', '18:00')).toBe('2026-11-28T18:00:00+02:00')
    expect(tallinnDateTime('2026-07-04', '12:30')).toBe('2026-07-04T12:30:00+03:00')
    expect(tallinnDateTime('2026-07-04', null)).toBe('2026-07-04')
  })

  it('«</script>» в тексте не закрывает тег', () => {
    const text = jsonLdText([{ '@type': 'Thing', name: '</script><b>' }])
    expect(text).not.toContain('</script>')
    expect(JSON.parse(text)['@graph'][0].name).toBe('</script><b>')
  })
})
