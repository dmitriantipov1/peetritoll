// Соцсети из «Контактов и часов» — подвал и страница «Контакты»; пустые не показываем (8.3).
// Google здесь нет (26.12.2026): карточка заведения — не соцсеть, ссылка встанет под отзывами «Ресторана»
import type { SiteContacts } from '#shared/site-contacts'

export const useSocialLinks = (contacts: () => SiteContacts | null | undefined) =>
  computed(() => {
    const c = contacts()
    return (
      [
        { label: 'Facebook', href: c?.facebook },
        { label: 'Instagram', href: c?.instagram },
        { label: 'TripAdvisor', href: c?.tripadvisor },
        { label: 'Foursquare', href: c?.foursquare },
      ] as const
    ).filter((s) => s.href)
  })
