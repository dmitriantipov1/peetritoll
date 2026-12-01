<script setup lang="ts">
// Сводка (8.10, 01.12.2026): свои графики по заявкам, визитам и магазину за год со сравнением
// с прошлым. Только активность на сайте и заявки, внесённые вручную; посетителей считает GA (8.9).
// Сотрудник видит заявки только своих видов, магазин — с доступом к «Заказам» (сервер так и отдаёт).
import { requestSections } from '~/utils/admin-nav'
import type { BarPoint } from '~/components/AdminBarChart.vue'
import { formatPrice } from '#shared/money'
import { plural } from '#shared/plural'
import { requestTypeNames, type RequestType } from '#shared/requests'
import type { Summary } from '#shared/summary'

definePageMeta({ layout: 'admin', access: [...requestSections, 'orders'] })
defineI18nRoute(false)
useHead({ title: 'Сводка — админка Peetri Toll' })

const year = ref<number | null>(null)
const { data, error, status } = await useFetch<Summary>('/api/admin/summary', {
  query: computed(() => (year.value ? { year: year.value } : {})),
})
watchEffect(() => {
  if (data.value && year.value === null) year.value = data.value.year
})

const s = computed(() => data.value)
const req = computed(() => s.value?.requests ?? null)
const shop = computed(() => s.value?.shop ?? null)

const monthNames = [
  'янв',
  'фев',
  'мар',
  'апр',
  'май',
  'июн',
  'июл',
  'авг',
  'сен',
  'окт',
  'ноя',
  'дек',
]
const monthsGen = [
  'января',
  'февраля',
  'марта',
  'апреля',
  'мая',
  'июня',
  'июля',
  'августа',
  'сентября',
  'октября',
  'ноября',
  'декабря',
]
const weekdayNames = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс']

/** Подпись отрезка сравнения: «1 января — 1 декабря» или «за год» */
const span = computed(() => {
  if (!s.value || s.value.cutoff === '12-31') return 'за год'
  const [m, d] = s.value.cutoff.split('-').map(Number)
  return `1 января — ${d} ${monthsGen[m! - 1]}`
})
const prevYear = computed(() => (s.value ? s.value.year - 1 : 0))

/** «+25 %» к прошлому году; не с чем сравнить — пусто */
function delta(now: number, prev: number): { text: string; cls: string } | null {
  if (!prev) return null
  const p = Math.round(((now - prev) / prev) * 100)
  if (p === 0) return { text: 'как в прошлом году', cls: '' }
  return {
    text: `${p > 0 ? '+' : '−'}${Math.abs(p)} % к ${prevYear.value}`,
    cls: p > 0 ? 'adm-stat__delta--up' : 'adm-stat__delta--down',
  }
}

const euros = (cents: number) => `${Math.round(cents / 100).toLocaleString('ru-RU')} €`
const share = (part: number, total: number) =>
  total ? `${Math.round((part / total) * 100)} %` : '—'

// ---------- Заявки по месяцам ----------

const typeFilter = ref<'all' | RequestType>('all')
watch(req, (r) => {
  if (r && typeFilter.value !== 'all' && !r.types.includes(typeFilter.value))
    typeFilter.value = 'all'
})
const requestMonths = computed<BarPoint[]>(() =>
  (req.value?.byMonth[typeFilter.value] ?? []).map((p) => ({
    label: monthNames[p.month - 1]!,
    value: p.value,
    prev: p.prev,
  })),
)

const visitMonths = computed<BarPoint[]>(() =>
  (req.value?.visitsByMonth ?? []).map((v) => ({
    label: monthNames[v.month - 1]!,
    value: v.guests,
    note: `${v.requests} ${plural(v.requests, ['заявка', 'заявки', 'заявок'])}`,
  })),
)
const weekdays = computed<BarPoint[]>(() =>
  (req.value?.weekdays ?? []).map((n, i) => ({ label: weekdayNames[i]!, value: n })),
)

const totalRow = computed(() => {
  const rows = req.value?.byType ?? []
  const sum = (k: 'total' | 'confirmed' | 'cancelled' | 'open' | 'site' | 'admin' | 'guests') =>
    rows.reduce((a, r) => a + r[k], 0)
  return {
    total: sum('total'),
    confirmed: sum('confirmed'),
    cancelled: sum('cancelled'),
    open: sum('open'),
    site: sum('site'),
    admin: sum('admin'),
    guests: sum('guests'),
  }
})

const leadDays = computed(() => (req.value?.leadDays ?? []).filter((l) => l.n))
const daysWord = (n: number) => plural(n, ['день', 'дня', 'дней'])

// ---------- Магазин ----------

const revenueMonths = computed<BarPoint[]>(() =>
  (shop.value?.byMonth ?? []).map((p) => ({
    label: monthNames[p.month - 1]!,
    value: p.value,
    prev: p.prev,
  })),
)

const hasRequests = computed(() => (req.value?.byType ?? []).some((r) => r.total))
</script>

<template>
  <div>
    <header class="adm-top">
      <div>
        <p class="adm-top__crumb">Работа</p>
        <h1 class="adm-top__title">Сводка</h1>
      </div>
      <div class="adm-top__actions">
        <a class="adm-top__site" href="https://analytics.google.com/" target="_blank" rel="noopener"
          >Посетители — в Google Analytics</a
        >
        <label v-if="s" class="adm-sum-year">
          <span class="adm-vh">Год</span>
          <select v-model="year" class="adm-select" :disabled="status === 'pending'">
            <option v-for="y in s.years" :key="y" :value="y">{{ y }}</option>
          </select>
        </label>
      </div>
    </header>

    <p v-if="error" class="adm-alert" role="alert">
      {{ apiErrorMessage(error, 'Не удалось загрузить сводку.') }}
    </p>

    <div v-if="s" class="adm-stack">
      <p class="adm-note">
        Только то, что пришло через сайт, и заявки, внесённые в админке; звонков здесь нет.
        Сравнение — с {{ prevYear }} годом {{ span === 'за год' ? 'целиком' : `за ${span}` }}.
      </p>

      <!-- Плитки -->
      <section class="adm-stats" aria-label="Главное за год" style="margin-bottom: 0">
        <template v-if="req">
          <div class="adm-stat">
            <p class="adm-stat__label">Заявок</p>
            <p class="adm-stat__num">{{ req.count }}</p>
            <p class="adm-stat__note">
              <span
                v-if="delta(req.count, req.prevCount)"
                class="adm-stat__delta"
                :class="delta(req.count, req.prevCount)!.cls"
                >{{ delta(req.count, req.prevCount)!.text }}</span
              >
              <template v-else>в {{ prevYear }} — {{ req.prevCount }}</template>
            </p>
          </div>
          <div class="adm-stat">
            <p class="adm-stat__label">Согласовано</p>
            <p class="adm-stat__num">{{ req.confirmed }}</p>
            <p class="adm-stat__note">
              {{ share(req.confirmed, req.count) }} заявок<template v-if="req.prevCount">
                · в {{ prevYear }} — {{ share(req.prevConfirmed, req.prevCount) }}</template
              >
            </p>
          </div>
          <div class="adm-stat">
            <p class="adm-stat__label">Гостей по заявкам</p>
            <p class="adm-stat__num">{{ req.guests }}</p>
            <p class="adm-stat__note">без отменённых · в {{ prevYear }} — {{ req.prevGuests }}</p>
          </div>
        </template>
        <div v-if="shop" class="adm-stat">
          <p class="adm-stat__label">Магазин</p>
          <p class="adm-stat__num">{{ euros(shop.revenueCents) }}</p>
          <p class="adm-stat__note">
            {{ shop.orders }} {{ plural(shop.orders, ['заказ', 'заказа', 'заказов']) }} ·
            <span
              v-if="delta(shop.revenueCents, shop.prevRevenueCents)"
              class="adm-stat__delta"
              :class="delta(shop.revenueCents, shop.prevRevenueCents)!.cls"
              >{{ delta(shop.revenueCents, shop.prevRevenueCents)!.text }}</span
            >
            <template v-else>в {{ prevYear }} — {{ euros(shop.prevRevenueCents) }}</template>
          </p>
        </div>
      </section>

      <template v-if="req">
        <!-- Заявки по месяцам -->
        <section class="adm-panel">
          <div class="adm-panel__head">
            <h2 class="adm-panel__title">Заявки по месяцам</h2>
            <p class="adm-panel__hint">по дате отправки</p>
          </div>
          <ul v-if="req.types.length > 1" class="chips" aria-label="Вид заявки">
            <li>
              <button
                class="chip"
                :class="{ 'is-active': typeFilter === 'all' }"
                type="button"
                :aria-pressed="typeFilter === 'all'"
                @click="typeFilter = 'all'"
              >
                Все
              </button>
            </li>
            <li v-for="t in req.types" :key="t">
              <button
                class="chip"
                :class="{ 'is-active': typeFilter === t }"
                type="button"
                :aria-pressed="typeFilter === t"
                @click="typeFilter = t"
              >
                {{ requestTypeNames[t] }}
              </button>
            </li>
          </ul>
          <AdminBarChart
            :points="requestMonths"
            :value-label="String(s.year)"
            :prev-label="String(prevYear)"
            label-title="Месяц"
          />
        </section>

        <!-- Виды заявок -->
        <section class="adm-table-wrap">
          <div class="adm-table-bar">
            <h2 class="adm-panel__title">Виды заявок за {{ s.year }}</h2>
          </div>
          <p v-if="!hasRequests" class="adm-note" style="padding: 16px">
            За {{ s.year }} год заявок нет.
          </p>
          <table v-else class="adm-table">
            <thead>
              <tr>
                <th scope="col">Вид</th>
                <th scope="col" class="num">Всего</th>
                <th scope="col" class="num">Согласовано</th>
                <th scope="col" class="num">Отменено</th>
                <th scope="col" class="num">Новые и в работе</th>
                <th scope="col" class="num">С сайта</th>
                <th scope="col" class="num">Внесены вручную</th>
                <th scope="col" class="num">Гостей</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="r in req.byType" :key="r.type">
                <td>{{ requestTypeNames[r.type] }}</td>
                <td class="num">{{ r.total }}</td>
                <td class="num">
                  {{ r.confirmed }}<small>{{ share(r.confirmed, r.total) }}</small>
                </td>
                <td class="num">
                  {{ r.cancelled }}<small>{{ share(r.cancelled, r.total) }}</small>
                </td>
                <td class="num">{{ r.open }}</td>
                <td class="num">{{ r.site }}</td>
                <td class="num">{{ r.admin }}</td>
                <td class="num">{{ r.guests || '—' }}</td>
              </tr>
              <tr v-if="req.byType.length > 1">
                <td><b>Всего</b></td>
                <td class="num">
                  <b>{{ totalRow.total }}</b>
                </td>
                <td class="num">
                  {{ totalRow.confirmed
                  }}<small>{{ share(totalRow.confirmed, totalRow.total) }}</small>
                </td>
                <td class="num">
                  {{ totalRow.cancelled
                  }}<small>{{ share(totalRow.cancelled, totalRow.total) }}</small>
                </td>
                <td class="num">{{ totalRow.open }}</td>
                <td class="num">{{ totalRow.site }}</td>
                <td class="num">{{ totalRow.admin }}</td>
                <td class="num">{{ totalRow.guests || '—' }}</td>
              </tr>
            </tbody>
          </table>
        </section>

        <!-- Когда приходят гости -->
        <div class="adm-sum-grid">
          <section class="adm-panel">
            <div class="adm-panel__head">
              <h2 class="adm-panel__title">Гостей по месяцам</h2>
              <p class="adm-panel__hint">по дате визита, без отменённых</p>
            </div>
            <AdminBarChart :points="visitMonths" value-label="Гостей" label-title="Месяц" />
          </section>
          <section class="adm-panel">
            <div class="adm-panel__head">
              <h2 class="adm-panel__title">Визиты по дням недели</h2>
              <p class="adm-panel__hint">заявок на этот день</p>
            </div>
            <AdminBarChart :points="weekdays" value-label="Заявок" label-title="День" />
          </section>
        </div>

        <section v-if="leadDays.length" class="adm-panel">
          <div class="adm-panel__head">
            <h2 class="adm-panel__title">За сколько дней до визита пишут</h2>
            <p class="adm-panel__hint">медиана: у половины заявок — меньше, у половины — больше</p>
          </div>
          <ul class="adm-stats" style="margin-bottom: 0">
            <li v-for="l in leadDays" :key="l.type" class="adm-stat">
              <p class="adm-stat__label">{{ requestTypeNames[l.type] }}</p>
              <p class="adm-stat__num">
                {{ l.median === 0 ? 'в тот же день' : `${l.median} ${daysWord(l.median!)}` }}
              </p>
              <p class="adm-stat__note">
                по {{ l.n }} {{ plural(l.n, ['заявке', 'заявкам', 'заявкам']) }}
              </p>
            </li>
          </ul>
        </section>
      </template>

      <!-- Откуда пришли -->
      <section class="adm-table-wrap">
        <div class="adm-table-bar">
          <h2 class="adm-panel__title">Откуда пришли</h2>
          <p class="adm-table-bar__note">
            метка UTM в ссылке, иначе сайт, с которого перешли; «Нет данных» — до 01.12.2026
          </p>
        </div>
        <p v-if="!s.channels.length" class="adm-note" style="padding: 16px">
          За {{ s.year }} год ничего нет.
        </p>
        <table v-else class="adm-table">
          <thead>
            <tr>
              <th scope="col">Откуда</th>
              <th v-if="req" scope="col" class="num">Заявок</th>
              <th v-if="req" scope="col" class="num">Согласовано</th>
              <th v-if="shop" scope="col" class="num">Заказов</th>
              <th v-if="shop" scope="col" class="num">Выручка</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="c in s.channels" :key="c.channel">
              <td>{{ c.channel }}</td>
              <td v-if="req" class="num">{{ c.requests || '—' }}</td>
              <td v-if="req" class="num">
                <template v-if="c.requests">
                  {{ c.confirmed }}<small>{{ share(c.confirmed, c.requests) }}</small>
                </template>
                <template v-else>—</template>
              </td>
              <td v-if="shop" class="num">{{ c.orders || '—' }}</td>
              <td v-if="shop" class="num">{{ c.orders ? formatPrice(c.revenueCents) : '—' }}</td>
            </tr>
          </tbody>
        </table>
      </section>

      <!-- Магазин -->
      <template v-if="shop">
        <section class="adm-panel">
          <div class="adm-panel__head">
            <h2 class="adm-panel__title">Магазин: выручка по месяцам</h2>
            <p class="adm-panel__hint">оплаченные заказы, по дате оплаты</p>
          </div>
          <AdminBarChart
            :points="revenueMonths"
            :format="euros"
            :min-step="100"
            :value-label="String(s.year)"
            :prev-label="String(prevYear)"
            label-title="Месяц"
          />
        </section>

        <div class="adm-sum-grid">
          <section class="adm-panel">
            <div class="adm-panel__head">
              <h2 class="adm-panel__title">Заказы за {{ s.year }}</h2>
            </div>
            <dl class="adm-facts">
              <div>
                <dt>Средний чек</dt>
                <dd>{{ shop.avgCents ? formatPrice(shop.avgCents) : '—' }}</dd>
              </div>
              <div>
                <dt>Обычные товары</dt>
                <dd>{{ formatPrice(shop.physicalCents) }}</dd>
              </div>
              <div>
                <dt>Цифровые товары</dt>
                <dd>{{ formatPrice(shop.digitalCents) }}</dd>
              </div>
              <div>
                <dt>Отменено после оплаты</dt>
                <dd>{{ shop.cancelledAfterPaid }}</dd>
              </div>
            </dl>
          </section>
          <section class="adm-table-wrap">
            <div class="adm-table-bar">
              <h2 class="adm-panel__title">Что покупают</h2>
              <p class="adm-table-bar__note">десять по выручке</p>
            </div>
            <p v-if="!shop.top.length" class="adm-note" style="padding: 16px">
              Оплаченных заказов за {{ s.year }} год нет.
            </p>
            <table v-else class="adm-table">
              <thead>
                <tr>
                  <th scope="col">Товар</th>
                  <th scope="col" class="num">Штук</th>
                  <th scope="col" class="num">Выручка</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="t in shop.top" :key="t.name">
                  <td>{{ t.name }}</td>
                  <td class="num">{{ t.qty }}</td>
                  <td class="num">{{ formatPrice(t.revenueCents) }}</td>
                </tr>
              </tbody>
            </table>
          </section>
        </div>
      </template>
    </div>
  </div>
</template>
