<script setup lang="ts">
// Письмо рассылки. Форма — components/AdminNewsletterForm.vue
import type { AdminNewsletter, NewsletterAudience } from '#shared/newsletters'

definePageMeta({ layout: 'admin', access: ['newsletter'] })
defineI18nRoute(false)
useHead({ title: 'Письмо — Рассылка — админка Peetri Toll' })

const route = useRoute()
const { data, error, refresh } = await useFetch<{
  newsletter: AdminNewsletter
  audience: NewsletterAudience
}>(() => `/api/admin/newsletters/${route.params.id}`)
</script>

<template>
  <div>
    <p v-if="error" class="adm-alert" role="alert">
      {{ apiErrorMessage(error, 'Не удалось загрузить письмо.') }}
    </p>
    <AdminNewsletterForm
      v-if="data"
      :key="data.newsletter.updatedAt"
      :newsletter="data.newsletter"
      :audience="data.audience"
      @saved="refresh"
    />
  </div>
</template>
