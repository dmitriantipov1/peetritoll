// Разделы бокового меню админки, по группам — как в прототипе (admin/*.html).
// access — разделы прав (shared/access.ts): пункт виден, если есть доступ хотя бы к одному.
// Используется в layouts/admin.vue и при входе — куда вести сотрудника.
import type { AdminIconName } from '~/components/AdminIcon.vue'
import type { Section } from '#shared/access'

export interface AdminNavItem {
  to: string
  label: string
  icon: AdminIconName
  access: readonly Section[]
  /** Счётчик рядом с пунктом — ключ из /api/admin/nav-counts */
  count?: 'requests' | 'orders' | 'leads'
}

export interface AdminNavGroup {
  title: string
  items: AdminNavItem[]
}

export const requestSections = [
  'requests.table',
  'requests.banquet',
  'requests.lunch',
  'requests.tours',
  'requests.events',
] as const satisfies readonly Section[]

export const adminNav: AdminNavGroup[] = [
  {
    title: 'Работа',
    items: [
      {
        to: '/admin',
        label: 'Заявки',
        icon: 'requests',
        access: requestSections,
        count: 'requests',
      },
      {
        to: '/admin/orders',
        label: 'Заказы',
        icon: 'orders',
        access: ['orders'],
        count: 'orders',
      },
      {
        to: '/admin/summary',
        label: 'Сводка',
        icon: 'summary',
        access: [...requestSections, 'orders'],
      },
    ],
  },
  {
    title: 'Содержимое',
    items: [
      { to: '/admin/menu', label: 'Меню', icon: 'menu', access: ['menu', 'menu.lunch'] },
      { to: '/admin/tours', label: 'Экскурсии', icon: 'tours', access: ['tours'] },
      { to: '/admin/authors', label: 'Авторы', icon: 'authors', access: ['authors'] },
      {
        to: '/admin/materials',
        label: 'Новости и мероприятия',
        icon: 'materials',
        access: ['materials'],
      },
      { to: '/admin/products', label: 'Товары', icon: 'products', access: ['products'] },
      { to: '/admin/gallery', label: 'Галерея', icon: 'gallery', access: ['gallery'] },
    ],
  },
  {
    title: 'Люди',
    items: [
      { to: '/admin/leads', label: 'Лиды', icon: 'leads', access: ['leads'], count: 'leads' },
      {
        to: '/admin/newsletters',
        label: 'Рассылка',
        icon: 'newsletter',
        access: ['newsletter'],
      },
      { to: '/admin/staff', label: 'Сотрудники', icon: 'staff', access: ['staff'] },
    ],
  },
  {
    title: 'Сайт',
    items: [
      {
        to: '/admin/contacts',
        label: 'Контакты и часы',
        icon: 'contacts',
        access: ['contacts'],
      },
      { to: '/admin/settings', label: 'Настройки сайта', icon: 'settings', access: ['settings'] },
    ],
  },
]

/** Первый пункт меню, доступный сотруднику, — куда вести после входа. */
export function firstAllowedPath(canAny: (list: readonly Section[]) => boolean): string {
  for (const group of adminNav) {
    for (const item of group.items) if (canAny(item.access)) return item.to
  }
  return '/admin'
}
