// Адрес гостя — для ограничения частоты (формы, вход). Доступно в серверном коде без импорта.
//
// За обратным прокси (Caddy, nginx на сервере) настоящий адрес — в X-Forwarded-For, иначе все
// гости выглядят как один адрес прокси. Но без прокси этот заголовок присылает сам браузер,
// и подставной адрес обходит ограничение. Поэтому заголовку верим только с NUXT_TRUST_PROXY=1,
// и берём последний адрес: его дописал наш прокси, а всё левее мог прислать кто угодно.
import type { H3Event } from 'h3'

export function clientIp(event: H3Event): string {
  if (useRuntimeConfig().trustProxy) {
    const chain = getRequestHeader(event, 'x-forwarded-for')
    const last = chain?.split(',').pop()?.trim()
    if (last) return last
  }
  return getRequestIP(event) ?? 'unknown'
}
