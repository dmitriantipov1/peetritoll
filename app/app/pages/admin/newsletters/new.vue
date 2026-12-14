<script setup lang="ts">
// Новое письмо рассылки. Форма — components/AdminNewsletterForm.vue
import type { NewsletterAudience } from '#shared/newsletters'

definePageMeta({ layout: 'admin', access: ['newsletter'] })
defineI18nRoute(false)
useHead({ title: 'Новое письмо — Рассылка — админка Peetri Toll' })

const { can } = useAdminUser()
if (!can('newsletter', 'edit')) await navigateTo('/admin/newsletters', { replace: true })

const { data, error } = await useFetch<{ audience: NewsletterAudience }>('/api/admin/newsletters')
</script>

<template>
  <div>
    <p v-if="error" class="adm-alert" role="alert">
      {{ apiErrorMessage(error, 'Не удалось загрузить рассылку.') }}
    </p>
    <AdminNewsletterForm v-if="data" :newsletter="null" :audience="data.audience" />
  </div>
</template>
