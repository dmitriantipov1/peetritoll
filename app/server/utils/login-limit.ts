// Защита входа от перебора паролей: не больше 5 неудачных попыток за 15 минут
// с одного адреса на одну почту и (28.11.2026) не больше 20 с одного адреса на любые почты —
// против перебора по списку адресов. Счётчик в памяти процесса — для одного сервера хватает,
// после перезапуска обнуляется.
const MAX_FAILS = 5
const MAX_FAILS_PER_IP = 20
const WINDOW_MS = 15 * 60 * 1000

const fails = new Map<string, { count: number; until: number }>()

function key(ip: string, email: string) {
  return `${ip}|${email}`
}
/** Все неудачи с адреса — отдельной записью (почта пустая: «|» в адресе почты не бывает) */
const ipKey = (ip: string) => `${ip}|`

function minutesLeft(k: string, max: number): number {
  const entry = fails.get(k)
  if (!entry || entry.until < Date.now() || entry.count < max) return 0
  return Math.ceil((entry.until - Date.now()) / 60000)
}

/** Сколько минут ждать, если попытки исчерпаны; 0 — можно пробовать. */
export function loginBlockedFor(ip: string, email: string): number {
  return Math.max(minutesLeft(key(ip, email), MAX_FAILS), minutesLeft(ipKey(ip), MAX_FAILS_PER_IP))
}

function bump(k: string) {
  const entry = fails.get(k)
  if (!entry || entry.until < Date.now()) {
    fails.set(k, { count: 1, until: Date.now() + WINDOW_MS })
  } else {
    entry.count++
  }
}

export function registerLoginFail(ip: string, email: string) {
  // Чтобы память не росла от перебора разных адресов, убираем истёкшие записи
  if (fails.size > 1000) {
    const now = Date.now()
    for (const [k, entry] of fails) if (entry.until < now) fails.delete(k)
  }
  bump(key(ip, email))
  bump(ipKey(ip))
}

export function resetLoginFails(ip: string, email: string) {
  fails.delete(key(ip, email))
}
