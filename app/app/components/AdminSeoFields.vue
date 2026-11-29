<script setup lang="ts">
// Поля «для поисковиков» (8.8) в формах материалов и товаров, на текущем языке формы.
// Пусто — сайт соберёт сам: серым в поле видно, что именно.
import {
  SEO_DESCRIPTION_MAX,
  SEO_TITLE_MAX,
  autoDescription,
  pageTitle,
  productAutoDescription,
} from '#shared/seo'

const props = defineProps<{
  /** Название материала или товара на этом языке — из него заголовок */
  name: string
  /** Откуда описание, по порядку: «Коротко», текст (HTML) — первое непустое */
  sources: (string | null | undefined)[]
  /** Товар: без описания — «Название — строка под названием» */
  product?: boolean
  /** Ключ ошибки сервера: translations.ru */
  issuePath: string
  issues: Record<string, string>
  lang: string
}>()

const title = defineModel<string>('title', { required: true })
const description = defineModel<string>('description', { required: true })

const autoTitle = computed(() => pageTitle(props.name))
const autoDesc = computed(() =>
  props.product
    ? productAutoDescription(props.name, props.sources[0], props.sources[1])
    : autoDescription(...props.sources),
)
const titleIssue = computed(() => props.issues[`${props.issuePath}.seoTitle`])
const descIssue = computed(() => props.issues[`${props.issuePath}.seoDescription`])
</script>

<template>
  <details class="adm-seo" :open="!!(title || description || titleIssue || descIssue)">
    <summary class="adm-legend-title">Для поисковиков ({{ lang.toUpperCase() }}) — по желанию</summary>
    <div class="field">
      <label :for="`seo-title-${lang}`">Заголовок для поиска</label>
      <input
        :id="`seo-title-${lang}`"
        v-model="title"
        type="text"
        :maxlength="SEO_TITLE_MAX"
        :placeholder="autoTitle"
        :aria-invalid="!!titleIssue"
      />
      <span v-if="titleIssue" class="adm-note adm-danger">{{ titleIssue }}</span>
      <span v-else class="adm-note">
        Пишется целиком, как в выдаче Google; пусто — как в поле серым ·
        {{ title.length }}/{{ SEO_TITLE_MAX }}
      </span>
    </div>
    <div class="field">
      <label :for="`seo-desc-${lang}`">Описание для поиска</label>
      <textarea
        :id="`seo-desc-${lang}`"
        v-model="description"
        rows="3"
        :maxlength="SEO_DESCRIPTION_MAX"
        :placeholder="autoDesc || 'Пока нечего взять — заполните текст или это поле'"
        :aria-invalid="!!descIssue"
      />
      <span v-if="descIssue" class="adm-note adm-danger">{{ descIssue }}</span>
      <span v-else class="adm-note">
        Строка под заголовком в выдаче и в превью ссылки в соцсетях; пусто — как в поле серым ·
        {{ description.length }}/{{ SEO_DESCRIPTION_MAX }}
      </span>
    </div>
  </details>
</template>

