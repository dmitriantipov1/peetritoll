// Уборка картинок (29.11.2026): какие картинки вставлены в текст и какие папки можно трогать
import { describe, expect, it } from 'vitest'
import { MEDIA_FOLDER, mediaFoldersInHtml } from '../shared/media'

describe('уборка картинок', () => {
  const id = '8df60205-2cd8-48ac-b76d-86e42a4757b1'

  it('картинки в тексте из редактора — по папке', () => {
    const html = `<p>Текст</p><img src="/uploads/2026/11/${id}/800.webp" alt=""><p>/uploads/ без картинки</p>`
    expect(mediaFoldersInHtml(html)).toEqual([`2026/11/${id}`])
  })

  it('на диске трогаем только папки вида год/месяц/uuid', () => {
    expect(MEDIA_FOLDER.test(`2026/11/${id}`)).toBe(true)
    expect(MEDIA_FOLDER.test('2026/11')).toBe(false)
    expect(MEDIA_FOLDER.test(`../11/${id}`)).toBe(false)
    expect(MEDIA_FOLDER.test(`2026/11/${id}/..`)).toBe(false)
  })
})
