<script setup lang="ts">
// Страница скачивания цифровой покупки (7.4, 28.11.2026). Сюда ведёт ссылка из письма «Заказ оплачен».
// Открытие страницы скачиваний не тратит — почтовые сервисы открывают ссылки из писем для проверки;
// тратит только кнопка «Скачать» (/api/site/download/<ключ>/file). Страница не индексируется,
// адрес с ключом не уходит в Referer.
import type { SiteDownload } from '#shared/orders'

const { t, locale } = useI18n()
const localePath = useLocalePath()
const route = useRoute()
const token = computed(() => String(route.params.token ?? ''))

const { data, refresh } = await useFetch<SiteDownload>(() => `/api/site/download/${token.value}`)

useHead({
  title: () => `${t('download.title')} — Tavern Peetri Toll`,
  meta: [
    { name: 'robots', content: 'noindex, nofollow' },
    { name: 'referrer', content: 'no-referrer' },
  ],
})

const fileUrl = computed(() => `/api/site/download/${token.value}/file`)
const dateLocale = { et: 'et-EE', en: 'en-GB', ru: 'ru-RU' } as const
const fmtLocale = computed(() => dateLocale[locale.value as keyof typeof dateLocale] ?? 'ru-RU')

function size(bytes: number) {
  const mb = bytes / 1024 / 1024
  const n = mb >= 1 ? mb : bytes / 1024
  const unit = mb >= 1 ? t('download.mb') : t('download.kb')
  return `${n.toLocaleString(fmtLocale.value, { maximumFractionDigits: 1 })} ${unit}`
}
function until(iso: string) {
  return new Date(iso).toLocaleDateString(fmtLocale.value, { timeZone: 'Europe/Tallinn' })
}

// После «Скачать» браузер остаётся на странице — обновим, сколько осталось
function downloaded() {
  setTimeout(() => refresh(), 1500)
}
</script>

<template>
  <div>
    <section class="page-hero page-hero--short">
      <img class="hero__bg" src="/images/weapons-1.jpg" alt="" />
      <div class="container page-hero__content">
        <p class="page-hero__crumb">
          <NuxtLink :to="localePath('/')">{{ t('nav.home') }}</NuxtLink> /
          <NuxtLink :to="localePath('/shop')">{{ t('nav.shop') }}</NuxtLink> /
          {{ t('download.crumb') }}
        </p>
        <h1 class="page-hero__title">{{ t('download.title') }}</h1>
        <p class="page-hero__lead">{{ t('download.lead') }}</p>
      </div>
    </section>

    <section class="section section--shop">
      <div class="container">
        <div class="bq-done order-done">
          <template v-if="data && data.state !== 'missing'">
            <p class="quote">{{ t('download.order', { n: data.orderId }) }}</p>
            <h2 class="intro__title">
              {{ data.name }}<template v-if="data.label"> ({{ data.label }})</template>
            </h2>
            <p>{{ data.filename }} · {{ size(data.size) }}</p>
            <p v-if="data.state === 'ok'">
              {{ t('download.left', { n: data.left, date: until(data.expiresAt) }) }}
            </p>
            <p v-else-if="data.state === 'expired'">{{ t('download.expired') }}</p>
            <p v-else>{{ t('download.used') }}</p>
          </template>
          <p v-else>{{ t('download.missing') }}</p>

          <div class="bq-done__actions">
            <a
              v-if="data?.state === 'ok'"
              class="btn btn--red"
              :href="fileUrl"
              download
              @click="downloaded"
              >{{ t('download.get') }}</a
            >
            <NuxtLink v-else class="btn btn--red" :to="localePath('/contacts')">{{
              t('download.contact')
            }}</NuxtLink>
            <NuxtLink class="btn" :to="localePath('/shop')">{{ t('orderDone.toShop') }}</NuxtLink>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
