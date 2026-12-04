<script setup lang="ts">
// Новый автор. Форма — components/AdminAuthorForm.vue
import type { AdminAuthor } from '#shared/authors'

definePageMeta({ layout: 'admin', access: ['authors'] })
defineI18nRoute(false)
useHead({ title: 'Новый автор — админка Peetri Toll' })

const { can } = useAdminUser()
if (!can('authors', 'edit')) await navigateTo('/admin/authors', { replace: true })

const { data, error } = await useFetch<AdminAuthor[]>('/api/admin/authors')
</script>

<template>
  <div>
    <p v-if="error" class="adm-alert" role="alert">
      {{ apiErrorMessage(error, 'Не удалось загрузить авторов.') }}
    </p>
    <AdminAuthorForm v-if="data" :authors="data" :author-id="null" />
  </div>
</template>
