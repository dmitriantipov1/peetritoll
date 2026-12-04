<script setup lang="ts">
// Автор «Музея». Форма — components/AdminAuthorForm.vue
import type { AdminAuthor } from '#shared/authors'

definePageMeta({ layout: 'admin', access: ['authors'] })
defineI18nRoute(false)
useHead({ title: 'Автор — админка Peetri Toll' })

const route = useRoute()
const { data, error } = await useFetch<AdminAuthor[]>('/api/admin/authors')
</script>

<template>
  <div>
    <p v-if="error" class="adm-alert" role="alert">
      {{ apiErrorMessage(error, 'Не удалось загрузить авторов.') }}
    </p>
    <AdminAuthorForm v-if="data" :authors="data" :author-id="Number(route.params.id)" />
  </div>
</template>
