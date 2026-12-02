// Согласие на cookies аналитики (8.9): выбор гостя в баннере — cookie pt_consent на полгода
// (необходимая: без неё баннер был бы на каждой странице). «Настройки cookies» в подвале
// открывают баннер снова — consentOpen.
import { CONSENT_COOKIE, CONSENT_MAX_AGE, isConsent, type Consent } from '#shared/analytics'

export function useConsent() {
  const cookie = useCookie<string | null>(CONSENT_COOKIE, {
    maxAge: CONSENT_MAX_AGE,
    sameSite: 'lax',
    path: '/',
    default: () => null,
  })
  const consent = computed<Consent | null>(() => (isConsent(cookie.value) ? cookie.value : null))
  const reopened = useState('consent-open', () => false)
  return {
    consent,
    /** Баннер виден: выбора ещё нет или гость открыл «Настройки cookies» */
    open: computed(() => consent.value === null || reopened.value),
    choose(value: Consent) {
      cookie.value = value
      reopened.value = false
    },
    reopen() {
      reopened.value = true
    },
  }
}
