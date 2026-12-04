<script setup lang="ts">
// Авторы «Музея» (7.2, решение 04.12.2026): карточки в «Музее» в этом порядке — перетаскиванием.
// Автор — components/AdminAuthorForm.vue
import { VueDraggable } from 'vue-draggable-plus'
import { authorBlockKindInfo, authorNameRu, type AdminAuthor } from '#shared/authors'

definePageMeta({ layout: 'admin', access: ['authors'] })
defineI18nRoute(false)
useHead({ title: 'Авторы — админка Peetri Toll' })

const { can } = useAdminUser()
const canEdit = computed(() => can('authors', 'edit'))

const { data, error, refresh } = await useFetch<AdminAuthor[]>('/api/admin/authors', {
  deep: true,
})
const list = ref<AdminAuthor[]>([])
watch(data, (v) => (list.value = v ? [...v] : []), { immediate: true })

const notice = ref('')

const role = (a: AdminAuthor) => a.texts.ru?.role || a.texts.et?.role || a.texts.en?.role || ''
/** «Работы · Выставки» — какие разделы есть на странице */
const sections = (a: AdminAuthor) =>
  a.blocks.map((b) => b.texts.ru?.title || authorBlockKindInfo[b.kind].name).join(' · ')

async function saveOrder() {
  notice.value = ''
  try {
    await $fetch<unknown>('/api/admin/authors/order', {
      method: 'PUT',
      body: { ids: list.value.map((a) => a.id) },
    })
  } catch (e) {
    notice.value = apiErrorMessage(e, 'Не удалось сохранить порядок. Попробуйте ещё раз.')
    await refresh()
  }
}
</script>

<template>
  <div>
    <header class="adm-top">
      <div>
        <p class="adm-top__crumb">Содержимое</p>
        <h1 class="adm-top__title">Авторы</h1>
      </div>
      <div v-if="canEdit" class="adm-top__actions">
        <NuxtLink class="btn btn--solid btn--sm" to="/admin/authors/new">Добавить автора</NuxtLink>
      </div>
    </header>

    <p v-if="error" class="adm-alert" role="alert">
      {{ apiErrorMessage(error, 'Не удалось загрузить авторов.') }}
    </p>
    <p v-if="!canEdit" class="adm-alert" role="note">У вас право только смотреть авторов.</p>
    <p v-if="notice" class="adm-alert" role="alert">{{ notice }}</p>

    <section v-if="data" class="adm-panel" aria-labelledby="p-authors" style="padding-bottom: 8px">
      <div class="adm-panel__head">
        <h2 id="p-authors" class="adm-panel__title">Авторы «Музея»</h2>
        <p class="adm-panel__hint">
          Карточки в разделе «Авторы» на странице «Музей» в этом порядке; у каждого — своя страница
        </p>
      </div>

      <p v-if="!list.length" class="adm-note" style="padding-bottom: 12px">
        Авторов пока нет. Добавьте первого — имя, род занятий, портрет и разделы страницы.
      </p>

      <table v-else class="adm-table">
        <thead>
          <tr>
            <th v-if="canEdit" scope="col"><span class="visually-hidden">Порядок</span></th>
            <th scope="col"><span class="visually-hidden">Портрет</span></th>
            <th scope="col">Автор</th>
            <th scope="col">Разделы страницы</th>
            <th scope="col">На сайте</th>
          </tr>
        </thead>
        <VueDraggable
          v-model="list"
          tag="tbody"
          handle=".adm-drag"
          :animation="150"
          :disabled="!canEdit"
          @end="saveOrder"
        >
          <tr v-for="a in list" :key="a.id" :class="{ 'adm-row--hidden': !a.locales.length }">
            <td v-if="canEdit">
              <span class="adm-drag" title="Перетащите, чтобы поменять порядок">
                <AdminDragIcon />
              </span>
            </td>
            <td>
              <img
                v-if="a.photo || a.legacyPhoto"
                class="adm-thumb"
                :src="a.photo?.url ?? a.legacyPhoto ?? ''"
                :srcset="a.photo?.srcset"
                sizes="56px"
                alt=""
              />
              <span v-else class="adm-thumb adm-thumb--empty" />
            </td>
            <td>
              <NuxtLink class="adm-dish__name" :to="`/admin/authors/${a.id}`">
                {{ authorNameRu(a.texts) }}
              </NuxtLink>
              <small>{{ role(a) }} · /authors/{{ a.slug }}</small>
            </td>
            <td>{{ sections(a) || '—' }}</td>
            <td>
              <AdminLangBadges :has="(l) => a.locales.includes(l)" />
            </td>
          </tr>
        </VueDraggable>
      </table>
    </section>
  </div>
</template>
