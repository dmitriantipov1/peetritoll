// Безопасность (8.7): файл товара — по содержимому, перебор паролей — по адресу
import { describe, expect, it } from 'vitest'
import { fileMatchesType } from '../shared/shop'
import { loginBlockedFor, registerLoginFail } from '../server/utils/login-limit'

const bytes = (...b: number[]) => new Uint8Array(b)
const text = (s: string) => new TextEncoder().encode(s)

describe('содержимое файла товара совпадает с расширением', () => {
  it('настоящие файлы проходят', () => {
    expect(fileMatchesType('pdf', text('%PDF-1.7\n'))).toBe(true)
    expect(fileMatchesType('epub', bytes(0x50, 0x4b, 0x03, 0x04, 0x14))).toBe(true)
    expect(fileMatchesType('zip', bytes(0x50, 0x4b, 0x05, 0x06))).toBe(true)
    expect(fileMatchesType('mp3', text('ID3\x04'))).toBe(true)
    expect(fileMatchesType('mp3', bytes(0xff, 0xfb, 0x90))).toBe(true)
    expect(fileMatchesType('m4b', text('\0\0\0\x20ftypM4B '))).toBe(true)
    expect(fileMatchesType('jpg', bytes(0xff, 0xd8, 0xff, 0xe0))).toBe(true)
    expect(fileMatchesType('png', bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toBe(true)
    expect(fileMatchesType('tiff', bytes(0x49, 0x49, 0x2a, 0x00))).toBe(true)
  })
  it('переименованная программа или чужой тип — нет', () => {
    expect(fileMatchesType('pdf', text('MZ\x90\0'))).toBe(false) // .exe
    expect(fileMatchesType('pdf', bytes(0x50, 0x4b, 0x03, 0x04))).toBe(false) // архив
    expect(fileMatchesType('png', text('<svg onload=alert(1)>'))).toBe(false)
    expect(fileMatchesType('mp3', bytes())).toBe(false)
    expect(fileMatchesType('exe', text('MZ'))).toBe(false)
  })
})

describe('перебор паролей', () => {
  it('5 неудач на одну почту — блок для неё', () => {
    for (let i = 0; i < 5; i++) registerLoginFail('10.0.0.1', 'a@peetritoll.test')
    expect(loginBlockedFor('10.0.0.1', 'a@peetritoll.test')).toBeGreaterThan(0)
    expect(loginBlockedFor('10.0.0.1', 'b@peetritoll.test')).toBe(0)
  })
  it('20 неудач с адреса на разные почты — блок для любой', () => {
    for (let i = 0; i < 20; i++) registerLoginFail('10.0.0.2', `u${i}@peetritoll.test`)
    expect(loginBlockedFor('10.0.0.2', 'new@peetritoll.test')).toBeGreaterThan(0)
    expect(loginBlockedFor('10.0.0.3', 'new@peetritoll.test')).toBe(0)
  })
})
