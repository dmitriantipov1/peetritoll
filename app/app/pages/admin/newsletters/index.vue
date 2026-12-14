<script setup lang="ts">
// Рассылка (8.2, этап 5, слой 3): письма подписчикам — черновики и отправленные.
// Письмо — components/AdminNewsletterForm.vue. Отправка подписчикам — слой 4.
import { contentLocales } from '#shared/locales'
import {
  newsletterLocales,
  newsletterStatusNames,
  newsletterTitle,
  type AdminNewsletter,
  type NewsletterAudience,
} from '#shared/newsletters'

definePageMeta({ layout: 'admin', access: ['newsletter'] })
defineI18nRoute(false)
useHead({ title: 'Рассылка — админка Peetri Toll' })

const { can } = useAdminUser()
const canEdit = computed(() => can('newsletter', 'edit'))

const { data, error } = await useFetch<{ list: AdminNewsletter[]; audience: NewsletterAudience }>(
  '/api/admin/newsletters',
)
const total = computed(() =>
  data.value ? contentLocales.reduce((n, l) => n + data.value!.audience[l], 0) : 0,
)
const date = (iso: string) =>
  new Intl.DateTimeFormat('ru-RU', { timeZone: 'Europe/Tallinn' }).format(new Date(iso))
const statusClass = {
  draft: 'adm-status--work',
  sending: 'adm-status--new',
  sent: 'adm-status--done',
}
</script>

<template>
  <div>
    <header class="adm-top">
      <div>
        <p class="adm-top__crumb">Люди</p>
        <h1 class="adm-top__title">Рассылка</h1>
      </div>
      <div v-if="canEdit" class="adm-top__actions">
        <NuxtLink class="btn btn--solid btn--sm" to="/admin/newsletters/new">Новое письмо</NuxtLink>
      </div>
    </header>

    <p v-if="error" class="adm-alert" role="alert">
      {{ apiErrorMessage(error, 'Не удалось загрузить рассылку.') }}
    </p>

    <template v-if="data">
      <section class="adm-stats" aria-label="Подписчики">
        <div class="adm-stat">
          <p class="adm-stat__label">Подписчиков</p>
          <p class="adm-stat__num">{{ total }}</p>
        </div>
        <div v-for="l in contentLocales" :key="l" class="adm-stat">
          <p class="adm-stat__label">Язык {{ l.toUpperCase() }}</p>
          <p class="adm-stat__num">{{ data.audience[l] }}</p>
        </div>
      </section>

      <section class="adm-panel" aria-labelledby="p-letters" style="padding-bottom: 8px">
        <div class="adm-panel__head">
          <h2 id="p-letters" class="adm-panel__title">Письма</h2>
          <p class="adm-panel__hint">
            Подписчики — лиды с рассылкой «да» и e-mail. Каждый получает письмо на своём языке, нет
            такого текста — на эстонском
          </p>
        </div>
        <p v-if="!data.list.length" class="adm-note" style="padding-bottom: 12px">
          Писем пока нет. Напишите первое — тему и текст хотя бы на одном языке.
        </p>
        <table v-else class="adm-table">
          <thead>
            <tr>
              <th scope="col">Тема</th>
              <th scope="col">Языки</th>
              <th scope="col">Состояние</th>
              <th scope="col">Изменено</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="n in data.list" :key="n.id">
              <td>
                <NuxtLink class="adm-dish__name" :to="`/admin/newsletters/${n.id}`">
                  {{ newsletterTitle(n.content) }}
                </NuxtLink>
              </td>
              <td>
                <AdminLangBadges :has="(l) => newsletterLocales(n.content).includes(l)" />
              </td>
              <td>
                <span class="adm-status" :class="statusClass[n.status]">
                  {{ newsletterStatusNames[n.status] }}
                </span>
              </td>
              <td>{{ date(n.sentAt ?? n.updatedAt) }}</td>
            </tr>
          </tbody>
        </table>
      </section>
    </template>
  </div>
</template>
