// Соцсети из «Контактов и часов» — подвал и страница «Контакты»; пустые не показываем (8.3)
import type { SiteContacts } from '#shared/site-contacts'

export const useSocialLinks = (contacts: () => SiteContacts | null | undefined) =>
  computed(() => {
    const c = contacts()
    return (
      [
        { label: 'Facebook', href: c?.facebook },
        { label: 'Instagram', href: c?.instagram },
        { label: 'Google', href: c?.google },
        { label: 'TripAdvisor', href: c?.tripadvisor },
        { label: 'Foursquare', href: c?.foursquare },
      ] as const
    ).filter((s) => s.href)
  })
