<script setup lang="ts">
// Макет админки: боковое меню слева, содержимое справа.
// Разметка и классы — из прототипа (admin/index.html). Desktop first, как и там.
// Сюда попадает только вошедший сотрудник: это проверяет middleware/admin.global.ts.
import { adminNav, type AdminNavItem } from '~/utils/admin-nav'
import { roles } from '#shared/access'
import { plural } from '#shared/plural'

// Админка на одном языке, без префикса /et, /en, /ru (5.1)
useHead({
  htmlAttrs: { lang: 'ru' },
  bodyAttrs: { class: 'adm-body' },
  meta: [{ name: 'viewport', content: 'width=1280' }],
})

const { user, canAny, logout } = useAdminUser()

// Раздела без доступа сотрудник не видит в меню; пустую группу тоже не показываем
const nav = computed(() =>
  adminNav
    .map((group) => ({ ...group, items: group.items.filter((item) => canAny(item.access)) }))
    .filter((group) => group.items.length > 0),
)

const userInitials = computed(() => initials(user.value?.name ?? ''))

// Счётчики новых заявок, заказов и лидов в меню (как в прототипе admin/index.html): пересчитываем при каждом
// переходе — сменили статус в карточке, вернулись к списку — цифра уже другая — и раз в минуту,
// чтобы заявка с сайта была видна, даже если никуда не переходить
const route = useRoute()
const { data: counts, refresh: refreshCounts } = await useFetch<{
  requests: number
  orders: number
  leads: number
}>('/api/admin/nav-counts', {
  key: 'admin-nav-counts',
  default: () => ({ requests: 0, orders: 0, leads: 0 }),
})
watch(
  () => route.fullPath,
  () => refreshCounts(),
)
let countsTimer: ReturnType<typeof setInterval> | undefined
onMounted(() => (countsTimer = setInterval(() => refreshCounts(), 60_000)))
onBeforeUnmount(() => clearInterval(countsTimer))
type CountKey = NonNullable<AdminNavItem['count']>
const countOf = (key: CountKey | undefined) => (key ? (counts.value?.[key] ?? 0) : 0)
/** Для программ чтения с экрана: «2 новые», «1 ждёт действия», «3 новых» */
function countLabel(key: CountKey | undefined): string {
  const n = countOf(key)
  if (key === 'orders') return `${n} ${plural(n, ['ждёт', 'ждут', 'ждут'])} действия`
  if (key === 'leads') return `${n} ${plural(n, ['новый', 'новых', 'новых'])}`
  return `${n} ${plural(n, ['новая', 'новые', 'новых'])}`
}
</script>

<template>
  <div class="adm">
    <aside class="adm-side">
      <NuxtLink class="adm-side__brand" to="/admin" aria-label="Админка Peetri Toll — главная">
        <img src="/images/logo.svg" alt="" width="109" height="57" />
        <span>Админка</span>
      </NuxtLink>

      <nav class="adm-nav" aria-label="Разделы админки">
        <div v-for="group in nav" :key="group.title" class="adm-nav__group">
          <p class="adm-nav__title">{{ group.title }}</p>
          <ul>
            <li v-for="item in group.items" :key="item.to">
              <!-- «Заявки» — корень /admin, поэтому подсветка только при точном совпадении -->
              <NuxtLink class="adm-nav__link" exact-active-class="is-current" :to="item.to">
                <AdminIcon :name="item.icon" />
                {{ item.label }}
                <span
                  v-if="countOf(item.count)"
                  class="adm-nav__count"
                  :aria-label="countLabel(item.count)"
                  >{{ countOf(item.count) }}</span
                >
              </NuxtLink>
            </li>
          </ul>
        </div>
      </nav>

      <div v-if="user" class="adm-side__user">
        <span class="adm-avatar" aria-hidden="true">{{ userInitials }}</span>
        <div>
          <b>{{ user.name }}</b>
          <span>{{ roles[user.role] }}</span>
        </div>
        <button type="button" @click="logout">Выйти</button>
      </div>
    </aside>

    <main class="adm-main">
      <slot />
    </main>
  </div>
</template>
