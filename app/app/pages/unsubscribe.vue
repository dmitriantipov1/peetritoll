<script setup lang="ts">
// Отписка от рассылки — сюда ведёт ссылка «Отписаться» из письма: /ru/unsubscribe?key=…
// Отписываем только по нажатию кнопки (POST), не открытием ссылки: почтовые сканеры
// открывают ссылки сами. «В один клик» из почтовой программы — без страницы (List-Unsubscribe).
import type { UnsubscribeResult } from '#shared/subscriptions'

const route = useRoute()
const { t } = useI18n()
const localePath = useLocalePath()

useHead({
  title: () => `${t('unsubscribe.title')} — Tavern Peetri Toll`,
  // Личная ссылка — не для поисковиков
  meta: [{ name: 'robots', content: 'noindex' }],
})

const key = computed(() => (typeof route.query.key === 'string' ? route.query.key : ''))
const sending = ref(false)
const result = ref<UnsubscribeResult | null>(key.value ? null : 'unknown')
const error = ref('')

async function confirm() {
  error.value = ''
  sending.value = true
  try {
    const res = await $fetch<{ result: UnsubscribeResult }>('/api/site/unsubscribe', {
      method: 'POST',
      body: { key: key.value },
    })
    result.value = res.result
  } catch (e) {
    // Повреждённая ссылка — та же «не нашли»; остальное — сбой, можно нажать ещё раз
    if ((e as { statusCode?: number }).statusCode === 400) result.value = 'unknown'
    else error.value = t('unsubscribe.failed')
  } finally {
    sending.value = false
  }
}
</script>

<template>
  <div>
    <PageHero
      :title="t('unsubscribe.title')"
      image="/images/restaurant-house.jpg"
      :crumb="t('unsubscribe.title')"
    />
    <section class="section section--bg1">
      <div class="container">
        <div class="bq-done subscribe-box">
          <template v-if="result === null">
            <p class="quote">{{ t('unsubscribe.lead') }}</p>
            <p>{{ t('unsubscribe.text') }}</p>
            <div class="bq-done__actions">
              <button class="btn btn--red" type="button" :disabled="sending" @click="confirm">
                {{ sending ? t('lunch.order.sending') : t('unsubscribe.confirm') }}
              </button>
            </div>
            <p v-if="error" class="form__error" role="alert">{{ error }}</p>
          </template>
          <template v-else>
            <p class="quote">{{ t(`unsubscribe.${result}.title`) }}</p>
            <p>{{ t(`unsubscribe.${result}.text`) }}</p>
            <div class="bq-done__actions">
              <NuxtLink class="btn" :to="localePath('/')">{{ t('unsubscribe.toHome') }}</NuxtLink>
            </div>
          </template>
        </div>
      </div>
    </section>
  </div>
</template>
