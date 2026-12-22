<script setup lang="ts">
// Автор «Музея» (7.2, решение 04.12.2026): «Об авторе» на трёх языках, портрет, адрес страницы,
// языки показа и разделы страницы — блоки по порядку (работы, выставки, записи, видео, книги,
// карточки, отзывы, свободный раздел). Новый (authorId = null) или существующий. Список — pages/admin/authors/index.vue
import { VueDraggable } from 'vue-draggable-plus'
import {
  authorBlockKindInfo,
  authorBlockKinds,
  authorNameRu,
  blockItemType,
  youtubeId,
  type AdminAuthor,
  type AuthorBlockKind,
  type AuthorBookOption,
  type AuthorFact,
} from '#shared/authors'
import type { MediaImage } from '#shared/media'
import { contentLocales, type ContentLocale } from '#shared/locales'
import { plural } from '#shared/plural'

const props = defineProps<{
  authors: AdminAuthor[]
  authorId: number | null
}>()

const { can } = useAdminUser()
const canEdit = computed(() => can('authors', 'edit'))
const base = '/admin/authors'

const author = computed(() =>
  props.authorId === null ? null : (props.authors.find((a) => a.id === props.authorId) ?? null),
)

const { data: books } = await useFetch<AuthorBookOption[]>('/api/admin/authors/books', {
  default: () => [],
})

// ---------- Форма ----------

const L = contentLocales
type PerLang<T> = Record<ContentLocale, T>
const perLang = <T,>(make: (l: ContentLocale) => T) =>
  Object.fromEntries(L.map((l) => [l, make(l)])) as PerLang<T>

let uidSeq = 0
const uid = () => ++uidSeq

interface FormItem {
  uid: number
  image: MediaImage | null
  legacyImage: string | null
  /** Ссылка или id ролика, как ввели */
  youtube: string
  productId: number | null
  caption: PerLang<string>
  /** Текст карточки или отзыва; у картины — описание для окна с фото */
  body: PerLang<string>
}
interface FormBlock {
  uid: number
  /** Раскрыт в форме — только для удобства, не сохраняется */
  open: boolean
  kind: AuthorBlockKind
  crumb: PerLang<string>
  title: PerLang<string>
  lead: PerLang<string>
  text: PerLang<string>
  listTitle: PerLang<string>
  cover: MediaImage | null
  legacyCover: string | null
  coverCaption: PerLang<string>
  youtube: string
  items: FormItem[]
}

const a = author.value
const tx = (l: ContentLocale) => a?.texts[l]
const form = reactive({
  slug: a?.slug ?? '',
  // Новый автор — сразу на русском: на нём его заводят (8.5)
  locales: [...(a?.locales ?? (['ru'] as ContentLocale[]))],
  photo: (a?.photo ?? null) as MediaImage | null,
  legacyPhoto: a?.legacyPhoto ?? null,
  name: perLang((l) => tx(l)?.name ?? ''),
  role: perLang((l) => tx(l)?.role ?? ''),
  summary: perLang((l) => tx(l)?.summary ?? ''),
  heroTitle: perLang((l) => tx(l)?.heroTitle ?? ''),
  heroLead: perLang((l) => tx(l)?.heroLead ?? ''),
  aboutCrumb: perLang((l) => tx(l)?.aboutCrumb ?? ''),
  aboutLead: perLang((l) => tx(l)?.aboutLead ?? ''),
  about: perLang((l) => tx(l)?.about ?? ''),
  quote: perLang((l) => tx(l)?.quote ?? ''),
  facts: perLang((l) => (tx(l)?.facts ?? []).map((f) => ({ ...f })) as AuthorFact[]),
  seoTitle: perLang((l) => tx(l)?.seoTitle ?? ''),
  seoDescription: perLang((l) => tx(l)?.seoDescription ?? ''),
  // Разделы сохранённого автора — свёрнуты: так их удобнее переставлять
  blocks: (a?.blocks ?? []).map((b): FormBlock => ({
    uid: uid(),
    open: false,
    kind: b.kind,
    crumb: perLang((l) => b.texts[l]?.crumb ?? ''),
    title: perLang((l) => b.texts[l]?.title ?? ''),
    lead: perLang((l) => b.texts[l]?.lead ?? ''),
    text: perLang((l) => b.texts[l]?.text ?? ''),
    listTitle: perLang((l) => b.texts[l]?.listTitle ?? ''),
    cover: b.cover,
    legacyCover: b.legacyCover,
    coverCaption: perLang((l) => b.coverCaption[l] ?? ''),
    youtube: b.youtube ?? '',
    items: b.items.map((i) => ({
      uid: uid(),
      image: i.image,
      legacyImage: i.legacyImage,
      youtube: i.youtube ?? '',
      productId: i.productId,
      caption: perLang((l) => i.caption[l] ?? ''),
      body: perLang((l) => i.body[l] ?? ''),
    })),
  })),
})
const lang = ref<ContentLocale>('ru')

const error = ref('')
const issues = ref<Record<string, string>>({})
const saving = ref(false)

/** Какие поля текста есть у раздела этого вида: вводный текст — у всех, кроме книг (14.12.2026) */
const hasText = (k: AuthorBlockKind) => k !== 'books'

// ---------- Факты ----------

function addFact() {
  form.facts[lang.value].push({ label: '', value: '' })
}

// ---------- Блоки ----------

const newKind = ref<AuthorBlockKind>('works')
function addBlock() {
  form.blocks.push({
    uid: uid(),
    open: true,
    kind: newKind.value,
    crumb: perLang(() => ''),
    title: perLang(() => ''),
    lead: perLang(() => ''),
    text: perLang(() => ''),
    listTitle: perLang(() => ''),
    cover: null,
    legacyCover: null,
    coverCaption: perLang(() => ''),
    youtube: '',
    items: [],
  })
  // Название по умолчанию — как вид блока, на русском
  form.blocks.at(-1)!.title.ru = authorBlockKindInfo[newKind.value].name
}
function setAllOpen(open: boolean) {
  for (const b of form.blocks) b.open = open
}

/** Строка в заголовке свёрнутого раздела: название и что внутри */
function blockSummary(b: FormBlock): string {
  const title = b.title[lang.value] || b.title.ru
  const n = b.items.length
  const word =
    b.kind === 'works'
      ? plural(n, ['картина', 'картины', 'картин'])
      : b.kind === 'shows'
        ? plural(n, ['афиша', 'афиши', 'афиш'])
        : b.kind === 'records'
          ? plural(n, ['запись', 'записи', 'записей'])
          : b.kind === 'cards'
            ? plural(n, ['карточка', 'карточки', 'карточек'])
            : b.kind === 'reviews'
              ? plural(n, ['отзыв', 'отзыва', 'отзывов'])
              : plural(n, ['книга', 'книги', 'книг'])
  const inside = blockItemType[b.kind]
    ? `${n} ${word}`
    : b.kind === 'video'
      ? b.youtube.trim()
        ? 'видео есть'
        : 'ссылки на видео нет'
      : b.text[lang.value] && b.text[lang.value] !== '<p></p>'
        ? 'текст есть'
        : 'текста нет'
  return [title ? `«${title}»` : '', inside].filter(Boolean).join(' · ')
}

function removeBlock(b: FormBlock) {
  const name = b.title.ru || authorBlockKindInfo[b.kind].name
  if (!confirm(`Убрать раздел «${name}» со страницы? Изменения сохранятся по кнопке «Сохранить».`))
    return
  form.blocks.splice(form.blocks.indexOf(b), 1)
}

const emptyItem = (): FormItem => ({
  uid: uid(),
  image: null,
  legacyImage: null,
  youtube: '',
  productId: null,
  caption: perLang(() => ''),
  body: perLang(() => ''),
})
function addItem(b: FormBlock) {
  b.items.push(emptyItem())
}
function removeItem(b: FormBlock, i: FormItem) {
  b.items.splice(b.items.indexOf(i), 1)
}

// Картины, афиши и карточки: можно выбрать сразу несколько файлов — каждый станет элементом
const uploading = ref<number | null>(null)
async function uploadImages(b: FormBlock, files: FileList | null) {
  if (!files?.length) return
  error.value = ''
  uploading.value = b.uid
  try {
    for (const file of files) {
      const body = new FormData()
      body.append('file', file)
      const image = await $fetch<MediaImage>('/api/admin/media', { method: 'POST', body })
      b.items.push({ ...emptyItem(), image })
    }
  } catch (e) {
    error.value = apiErrorMessage(e, 'Не удалось загрузить фото. Попробуйте ещё раз.')
  } finally {
    uploading.value = null
  }
}

// Карточка: фото можно поставить или заменить у готовой карточки
async function uploadItemImage(i: FormItem, files: FileList | null) {
  const file = files?.[0]
  if (!file) return
  error.value = ''
  uploading.value = i.uid
  try {
    const body = new FormData()
    body.append('file', file)
    i.image = await $fetch<MediaImage>('/api/admin/media', { method: 'POST', body })
    i.legacyImage = null
  } catch (e) {
    error.value = apiErrorMessage(e, 'Не удалось загрузить фото. Попробуйте ещё раз.')
  } finally {
    uploading.value = null
  }
}

// ---------- Сохранение ----------

const clean = (values: PerLang<string>) =>
  Object.fromEntries(L.filter((l) => values[l].trim()).map((l) => [l, values[l].trim()]))

/** Ссылку YouTube — в id; не распознали — ошибка с названием раздела */
function ytOrError(value: string, where: string): string | null | undefined {
  if (!value.trim()) return null
  const id = youtubeId(value)
  if (!id) error.value = `${where}: ссылка на YouTube не распознана — вставьте адрес ролика`
  return id ?? undefined
}

function body() {
  const texts = Object.fromEntries(
    L.filter((l) => form.name[l].trim()).map((l) => [
      l,
      {
        name: form.name[l].trim(),
        role: form.role[l].trim(),
        summary: form.summary[l].trim(),
        heroTitle: form.heroTitle[l].trim(),
        heroLead: form.heroLead[l].trim(),
        aboutCrumb: form.aboutCrumb[l].trim(),
        aboutLead: form.aboutLead[l].trim(),
        about: form.about[l] === '<p></p>' ? '' : form.about[l],
        quote: form.quote[l].trim(),
        facts: form.facts[l]
          .map((f) => ({ label: f.label.trim(), value: f.value.trim() }))
          .filter((f) => f.label && f.value),
        seoTitle: form.seoTitle[l].trim(),
        seoDescription: form.seoDescription[l].trim(),
      },
    ]),
  )
  const blocks = form.blocks.map((b, n) => {
    const where = `Раздел ${n + 2} «${b.title.ru || authorBlockKindInfo[b.kind].name}»`
    const before = error.value
    const block = {
      kind: b.kind,
      texts: Object.fromEntries(
        L.map((l) => [
          l,
          {
            crumb: b.crumb[l].trim(),
            title: b.title[l].trim(),
            lead: b.lead[l].trim(),
            text: b.text[l] === '<p></p>' ? '' : b.text[l],
            listTitle: b.kind === 'records' ? b.listTitle[l].trim() : '',
          },
        ]).filter(([, t]) => Object.values(t as object).some(Boolean)),
      ),
      coverId: b.cover?.id ?? null,
      legacyCover: b.cover ? null : b.legacyCover,
      coverCaption: clean(b.coverCaption),
      youtube: b.kind === 'video' ? (ytOrError(b.youtube, where) ?? null) : null,
      items: b.items.map((i) => ({
        imageId: i.image?.id ?? null,
        legacyImage: i.image ? null : i.legacyImage,
        youtube: b.kind === 'records' ? (ytOrError(i.youtube, where) ?? null) : null,
        productId: i.productId,
        caption: clean(i.caption),
        body: clean(i.body),
      })),
    }
    // Ошибка в этом разделе — раскрыть его, чтобы было видно, что поправить
    if (error.value !== before) b.open = true
    return block
  })
  return {
    slug: form.slug.trim(),
    locales: L.filter((l) => form.locales.includes(l)),
    photoId: form.photo?.id ?? null,
    legacyPhoto: form.photo ? null : form.legacyPhoto,
    texts,
    blocks,
  }
}

async function save() {
  error.value = ''
  issues.value = {}
  const payload = body()
  if (error.value) return
  saving.value = true
  try {
    if (props.authorId === null) {
      await $fetch<unknown>('/api/admin/authors', { method: 'POST', body: payload })
    } else {
      await $fetch<unknown>(`/api/admin/authors/${props.authorId}`, {
        method: 'PUT',
        body: payload,
      })
    }
    await navigateTo(base)
  } catch (e) {
    error.value = apiErrorMessage(e, 'Не удалось сохранить. Попробуйте ещё раз.')
    issues.value = apiErrorIssues(e)
  } finally {
    saving.value = false
  }
}

async function remove() {
  if (props.authorId === null) return
  const name = authorNameRu(author.value?.texts ?? {}) || 'этого автора'
  if (!confirm(`Удалить автора «${name}» вместе со страницей и всеми разделами?`)) return
  try {
    await $fetch<unknown>(`/api/admin/authors/${props.authorId}`, { method: 'DELETE' })
    await navigateTo(base)
  } catch (e) {
    error.value = apiErrorMessage(e, 'Не удалось удалить. Попробуйте ещё раз.')
  }
}

const title = computed(() => form.name.ru || form.name.et || form.name.en || 'Новый автор')
</script>

<template>
  <form @submit.prevent="save">
    <header class="adm-top">
      <div>
        <NuxtLink class="adm-back" :to="base">← Авторы</NuxtLink>
        <h1 class="adm-top__title">{{ title }}</h1>
      </div>
      <div v-if="canEdit" class="adm-top__actions">
        <NuxtLink
          v-if="authorId !== null && form.slug"
          class="adm-top__site"
          :to="`/ru/authors/${form.slug}`"
          target="_blank"
          >Страница на сайте</NuxtLink
        >
        <NuxtLink class="btn btn--sm" :to="base">Отмена</NuxtLink>
        <button class="btn btn--solid btn--sm" type="submit" :disabled="saving">
          {{ saving ? 'Сохраняем…' : 'Сохранить' }}
        </button>
      </div>
    </header>

    <p v-if="authorId !== null && !author" class="adm-alert" role="alert">Автор не найден.</p>
    <p v-if="!canEdit" class="adm-alert" role="note">У вас право только смотреть авторов.</p>
    <p v-if="error" class="adm-alert" role="alert">{{ error }}</p>

    <fieldset
      v-if="authorId === null || author"
      :disabled="!canEdit"
      style="border: 0; padding: 0; margin: 0; min-width: 0"
    >
      <div class="adm-layout">
        <div class="adm-stack">
          <!-- Язык — один на всю форму -->
          <div class="adm-lang-tabs adm-author-lang" role="tablist" aria-label="Язык текстов">
            <button
              v-for="l in L"
              :key="l"
              type="button"
              role="tab"
              :aria-selected="lang === l"
              :class="{ 'is-untranslated': !form.name[l].trim() }"
              @click="lang = l"
            >
              {{ l.toUpperCase() }}
            </button>
          </div>

          <!-- Об авторе -->
          <section class="adm-panel" aria-labelledby="p-about">
            <div class="adm-panel__head">
              <h2 id="p-about" class="adm-panel__title">Об авторе ({{ lang.toUpperCase() }})</h2>
              <p class="adm-panel__hint">Карточка в «Музее», баннер и первый раздел страницы</p>
            </div>
            <div class="adm-stack" style="gap: 16px">
              <div class="adm-grid-2">
                <div class="field">
                  <label for="a-name">Имя</label>
                  <input
                    id="a-name"
                    v-model="form.name[lang]"
                    type="text"
                    maxlength="120"
                    placeholder="Андрей Кириллов"
                  />
                </div>
                <div class="field">
                  <label for="a-role">Род занятий</label>
                  <input
                    id="a-role"
                    v-model="form.role[lang]"
                    type="text"
                    maxlength="160"
                    placeholder="Художник, график"
                  />
                </div>
              </div>
              <div class="field">
                <label for="a-summary">Коротко</label>
                <textarea
                  id="a-summary"
                  v-model="form.summary[lang]"
                  rows="3"
                  maxlength="600"
                  aria-describedby="a-summary-hint"
                />
                <span id="a-summary-hint" class="adm-note">
                  Карточка в «Музее» и описание для поиска; на странице — первым абзацем, если
                  рассказа ниже нет
                </span>
              </div>
              <div class="adm-grid-2">
                <div class="field">
                  <label for="a-hero">Баннер: заголовок</label>
                  <input
                    id="a-hero"
                    v-model="form.heroTitle[lang]"
                    type="text"
                    maxlength="120"
                    :placeholder="form.name[lang] || 'Пусто — имя'"
                  />
                </div>
                <div class="field">
                  <label for="a-hero-lead">Баннер: строка под заголовком</label>
                  <input
                    id="a-hero-lead"
                    v-model="form.heroLead[lang]"
                    type="text"
                    maxlength="200"
                    :placeholder="form.role[lang] || 'Пусто — род занятий'"
                  />
                </div>
              </div>
              <div class="adm-grid-2">
                <div class="field">
                  <label for="a-crumb">Надзаголовок раздела</label>
                  <input
                    id="a-crumb"
                    v-model="form.aboutCrumb[lang]"
                    type="text"
                    maxlength="100"
                    placeholder="Об авторе"
                  />
                </div>
                <div class="field">
                  <label for="a-lead">Заголовок над рассказом</label>
                  <input
                    id="a-lead"
                    v-model="form.aboutLead[lang]"
                    type="text"
                    maxlength="200"
                    placeholder="Свидетельница перемен"
                  />
                </div>
              </div>
              <AdminRichText
                :key="`about-${lang}`"
                v-model="form.about[lang]"
                :disabled="!canEdit"
                label="Рассказ об авторе"
              />
              <div class="field">
                <label for="a-quote">Цитата под портретом</label>
                <input
                  id="a-quote"
                  v-model="form.quote[lang]"
                  type="text"
                  maxlength="300"
                  placeholder="Мой способ шутить — это рассказывать правду."
                />
              </div>
              <fieldset class="adm-facts-edit">
                <legend class="adm-legend-title">Факты</legend>
                <div v-for="(f, n) in form.facts[lang]" :key="n" class="adm-fact-row">
                  <input
                    v-model="f.label"
                    type="text"
                    maxlength="60"
                    placeholder="Кто"
                    :aria-label="`Факт ${n + 1}: подпись`"
                  />
                  <input
                    v-model="f.value"
                    type="text"
                    maxlength="300"
                    placeholder="Художник, график"
                    :aria-label="`Факт ${n + 1}: значение`"
                  />
                  <button
                    class="adm-link-btn adm-danger"
                    type="button"
                    @click="form.facts[lang].splice(n, 1)"
                  >
                    Убрать
                  </button>
                </div>
                <button class="adm-link-btn" type="button" @click="addFact">+ Добавить факт</button>
              </fieldset>
              <AdminSeoFields
                v-model:title="form.seoTitle[lang]"
                v-model:description="form.seoDescription[lang]"
                :name="form.name[lang]"
                :sources="[form.summary[lang], form.about[lang]]"
                :issue-path="`texts.${lang}`"
                :issues="issues"
                :lang="lang"
              />
            </div>
          </section>

          <!-- Разделы страницы -->
          <section class="adm-panel" aria-labelledby="p-blocks">
            <div class="adm-panel__head">
              <h2 id="p-blocks" class="adm-panel__title">
                Разделы страницы ({{ lang.toUpperCase() }})
              </h2>
              <p class="adm-panel__hint">
                После «Об авторе», в этом порядке; пустой раздел на сайте не показывается
              </p>
            </div>

            <p v-if="form.blocks.length > 1" class="adm-blocks-toggle">
              <button class="adm-link-btn" type="button" @click="setAllOpen(false)">
                Свернуть все
              </button>
              ·
              <button class="adm-link-btn" type="button" @click="setAllOpen(true)">
                Развернуть все
              </button>
              <span class="adm-note">— свёрнутые разделы удобнее перетаскивать</span>
            </p>

            <p v-if="!form.blocks.length" class="adm-note" style="margin-bottom: 16px">
              Разделов пока нет — добавьте ниже: работы, выставки, записи, видео, книги или свой
              текст.
            </p>

            <VueDraggable
              v-model="form.blocks"
              class="adm-blocks"
              handle=".adm-block__drag"
              :animation="150"
              :disabled="!canEdit"
            >
              <article v-for="(b, n) in form.blocks" :key="b.uid" class="adm-block">
                <header class="adm-block__head">
                  <span class="adm-drag adm-block__drag" title="Перетащите, чтобы поменять порядок">
                    <AdminDragIcon />
                  </span>
                  <button
                    class="adm-block__toggle"
                    type="button"
                    :aria-expanded="b.open"
                    :aria-controls="`b-${b.uid}-body`"
                    @click="b.open = !b.open"
                  >
                    <span class="adm-block__kind">
                      {{ String(n + 2).padStart(2, '0') }} · {{ authorBlockKindInfo[b.kind].name }}
                    </span>
                    <span class="adm-note">
                      {{ b.open ? authorBlockKindInfo[b.kind].hint : blockSummary(b) }}
                    </span>
                  </button>
                  <button class="adm-link-btn adm-danger" type="button" @click="removeBlock(b)">
                    Убрать раздел
                  </button>
                </header>

                <div v-show="b.open" :id="`b-${b.uid}-body`" class="adm-block__body">
                  <div class="adm-grid-2">
                    <div class="field">
                      <label :for="`b-${b.uid}-crumb`">Надзаголовок</label>
                      <input
                        :id="`b-${b.uid}-crumb`"
                        v-model="b.crumb[lang]"
                        type="text"
                        maxlength="100"
                        placeholder="По желанию: Живопись и графика"
                      />
                    </div>
                    <div class="field">
                      <label :for="`b-${b.uid}-title`">Название раздела</label>
                      <input
                        :id="`b-${b.uid}-title`"
                        v-model="b.title[lang]"
                        type="text"
                        maxlength="150"
                        :placeholder="authorBlockKindInfo[b.kind].name"
                      />
                    </div>
                  </div>

                  <!-- Над книгами — только заголовок, без текста (22.12.2026) -->
                  <div v-if="!hasText(b.kind)" class="field">
                    <label :for="`b-${b.uid}-lead`">Заголовок над книгами — по желанию</label>
                    <input
                      :id="`b-${b.uid}-lead`"
                      v-model="b.lead[lang]"
                      type="text"
                      maxlength="200"
                    />
                  </div>
                  <template v-if="hasText(b.kind)">
                    <div class="field">
                      <label :for="`b-${b.uid}-lead`">Заголовок над текстом</label>
                      <input
                        :id="`b-${b.uid}-lead`"
                        v-model="b.lead[lang]"
                        type="text"
                        maxlength="200"
                      />
                    </div>
                    <AdminRichText
                      :key="`b-${b.uid}-${lang}`"
                      v-model="b.text[lang]"
                      :disabled="!canEdit"
                      :label="`Текст раздела ${n + 2}`"
                    />
                  </template>

                  <!-- Видео -->
                  <div v-if="b.kind === 'video'" class="field">
                    <label :for="`b-${b.uid}-yt`">Ссылка на YouTube</label>
                    <input
                      :id="`b-${b.uid}-yt`"
                      v-model="b.youtube"
                      type="url"
                      placeholder="https://youtu.be/…"
                    />
                  </div>

                  <!-- Записи: заголовок над списком -->
                  <div v-if="b.kind === 'records'" class="field">
                    <label :for="`b-${b.uid}-lt`">Заголовок над списком</label>
                    <input
                      :id="`b-${b.uid}-lt`"
                      v-model="b.listTitle[lang]"
                      type="text"
                      maxlength="100"
                      placeholder="Послушать отрывок"
                    />
                  </div>

                  <!-- Записи: обложка над списком — превью слева, загрузка справа; на сайте она маленькая -->
                  <div v-if="b.kind === 'records'" class="adm-block__cover">
                    <p class="adm-legend-title">Обложка над списком — по желанию</p>
                    <AdminImageUpload
                      v-model:image="b.cover"
                      v-model:legacy="b.legacyCover"
                      :disabled="!canEdit"
                      alt="Обложка над записями"
                      :good-width="300"
                    />
                    <div class="field">
                      <label :for="`b-${b.uid}-cc`">Подпись к обложке</label>
                      <input
                        :id="`b-${b.uid}-cc`"
                        v-model="b.coverCaption[lang]"
                        type="text"
                        maxlength="200"
                        placeholder="Аудиокнига «Байки из-за барной стойки»"
                      />
                    </div>
                  </div>

                  <!-- Элементы -->
                  <template v-if="blockItemType[b.kind]">
                    <p class="adm-legend-title" style="margin-top: 8px">
                      {{
                        blockItemType[b.kind] === 'image'
                          ? b.kind === 'shows'
                            ? 'Афиши'
                            : 'Картины'
                          : blockItemType[b.kind] === 'record'
                            ? 'Записи'
                            : blockItemType[b.kind] === 'card'
                              ? 'Карточки'
                              : blockItemType[b.kind] === 'review'
                                ? 'Отзывы'
                                : 'Книги'
                      }}
                    </p>
                    <VueDraggable
                      v-model="b.items"
                      class="adm-items"
                      handle=".adm-item__drag"
                      :animation="150"
                      :disabled="!canEdit"
                    >
                      <div
                        v-for="(i, k) in b.items"
                        :key="i.uid"
                        class="adm-item"
                        :class="{
                          'adm-item--rows':
                            b.kind === 'works' || b.kind === 'cards' || b.kind === 'reviews',
                          'adm-item--noimg': b.kind === 'reviews',
                        }"
                      >
                        <span
                          class="adm-drag adm-item__drag"
                          title="Перетащите, чтобы поменять порядок"
                        >
                          <AdminDragIcon />
                        </span>
                        <template v-if="blockItemType[b.kind] === 'image'">
                          <img
                            class="adm-item__img"
                            :src="i.image?.url ?? i.legacyImage ?? ''"
                            :srcset="i.image?.srcset"
                            sizes="96px"
                            alt=""
                          />
                          <input
                            v-if="b.kind !== 'works'"
                            v-model="i.caption[lang]"
                            type="text"
                            maxlength="300"
                            placeholder="Подпись: название, техника, год"
                            :aria-label="`Подпись ${k + 1}`"
                          />
                          <!-- Работы: подпись видна под картиной, описание — в окне с фото (14.12.2026) -->
                          <div v-else class="adm-item__fields">
                            <input
                              v-model="i.caption[lang]"
                              type="text"
                              maxlength="300"
                              placeholder="Подпись под картиной: «Портреты»"
                              :aria-label="`Картина ${k + 1}: подпись`"
                            />
                            <input
                              v-model="i.body[lang]"
                              type="text"
                              maxlength="2000"
                              placeholder="Описание в окне: название, техника, год"
                              :aria-label="`Картина ${k + 1}: описание`"
                            />
                          </div>
                        </template>
                        <!-- Карточка: фото (нажать — поставить или заменить), заголовок, текст -->
                        <template v-else-if="blockItemType[b.kind] === 'card'">
                          <label
                            class="adm-item__pick"
                            :title="i.image || i.legacyImage ? 'Заменить фото' : 'Поставить фото'"
                          >
                            <img
                              v-if="i.image || i.legacyImage"
                              class="adm-item__img"
                              :src="i.image?.url ?? i.legacyImage ?? ''"
                              :srcset="i.image?.srcset"
                              sizes="96px"
                              alt=""
                            />
                            <span v-else class="adm-item__img adm-item__noimg">{{
                              uploading === i.uid ? 'Загружаем…' : 'Фото'
                            }}</span>
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              hidden
                              :disabled="!canEdit || uploading !== null"
                              @change="
                                uploadItemImage(i, ($event.target as HTMLInputElement).files)
                                ;($event.target as HTMLInputElement).value = ''
                              "
                            />
                          </label>
                          <div class="adm-item__fields">
                            <input
                              v-model="i.caption[lang]"
                              type="text"
                              maxlength="300"
                              placeholder="Заголовок карточки"
                              :aria-label="`Карточка ${k + 1}: заголовок`"
                            />
                            <textarea
                              v-model="i.body[lang]"
                              rows="3"
                              maxlength="2000"
                              placeholder="Текст карточки"
                              :aria-label="`Карточка ${k + 1}: текст`"
                            />
                          </div>
                        </template>
                        <!-- Отзыв: текст и подпись -->
                        <div
                          v-else-if="blockItemType[b.kind] === 'review'"
                          class="adm-item__fields"
                        >
                          <textarea
                            v-model="i.body[lang]"
                            rows="3"
                            maxlength="2000"
                            placeholder="Текст отзыва"
                            :aria-label="`Отзыв ${k + 1}: текст`"
                          />
                          <input
                            v-model="i.caption[lang]"
                            type="text"
                            maxlength="300"
                            placeholder="Подпись: «Посетитель выставки»"
                            :aria-label="`Отзыв ${k + 1}: подпись`"
                          />
                        </div>
                        <template v-else-if="blockItemType[b.kind] === 'record'">
                          <input
                            v-model="i.caption[lang]"
                            type="text"
                            maxlength="300"
                            placeholder="Название записи"
                            :aria-label="`Запись ${k + 1}: название`"
                          />
                          <input
                            v-model="i.youtube"
                            type="url"
                            placeholder="Ссылка YouTube; пусто — «запись скоро»"
                            :aria-label="`Запись ${k + 1}: ссылка`"
                          />
                        </template>
                        <template v-else>
                          <select
                            v-model="i.productId"
                            class="adm-select"
                            :aria-label="`Книга ${k + 1}`"
                          >
                            <option :value="null" disabled>Выберите книгу</option>
                            <option v-for="o in books" :key="o.id" :value="o.id">
                              {{ o.name }}
                            </option>
                          </select>
                        </template>
                        <button
                          class="adm-link-btn adm-danger"
                          type="button"
                          @click="removeItem(b, i)"
                        >
                          Убрать
                        </button>
                      </div>
                    </VueDraggable>
                    <p class="adm-block__add">
                      <label
                        v-if="blockItemType[b.kind] === 'image' || blockItemType[b.kind] === 'card'"
                        class="btn btn--sm"
                      >
                        {{
                          uploading === b.uid
                            ? 'Загружаем…'
                            : b.kind === 'cards'
                              ? 'Добавить карточки с фото'
                              : 'Добавить фото'
                        }}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          multiple
                          hidden
                          :disabled="!canEdit || uploading !== null"
                          @change="
                            uploadImages(b, ($event.target as HTMLInputElement).files)
                            ;($event.target as HTMLInputElement).value = ''
                          "
                        />
                      </label>
                      <button
                        v-if="blockItemType[b.kind] !== 'image'"
                        :class="blockItemType[b.kind] === 'card' ? 'adm-link-btn' : 'btn btn--sm'"
                        type="button"
                        @click="addItem(b)"
                      >
                        {{
                          blockItemType[b.kind] === 'record'
                            ? 'Добавить запись'
                            : blockItemType[b.kind] === 'card'
                              ? 'Карточка без фото'
                              : blockItemType[b.kind] === 'review'
                                ? 'Добавить отзыв'
                                : 'Добавить книгу'
                        }}
                      </button>
                    </p>
                  </template>
                </div>
              </article>
            </VueDraggable>

            <div v-if="canEdit" class="adm-block-new">
              <label for="b-new" class="adm-legend-title">Новый раздел</label>
              <select id="b-new" v-model="newKind" class="adm-select">
                <option v-for="k in authorBlockKinds" :key="k" :value="k">
                  {{ authorBlockKindInfo[k].name }}
                </option>
              </select>
              <button class="btn btn--sm" type="button" @click="addBlock">Добавить раздел</button>
            </div>
          </section>
        </div>

        <aside class="adm-stack" aria-label="Портрет, адрес и показ">
          <section class="adm-panel" aria-labelledby="p-photo">
            <div class="adm-panel__head">
              <h2 id="p-photo" class="adm-panel__title">Портрет</h2>
            </div>
            <AdminImageUpload
              v-model:image="form.photo"
              v-model:legacy="form.legacyPhoto"
              :disabled="!canEdit"
              alt="Портрет автора"
              compact
            />
            <p class="adm-note" style="margin-top: 8px">Вертикальный, 3:4, от 900 px в ширину</p>
          </section>

          <section class="adm-panel" aria-labelledby="p-slug">
            <h2 id="p-slug" class="adm-panel__title" style="margin-bottom: 14px">Адрес страницы</h2>
            <div class="field">
              <label for="a-slug">/authors/…</label>
              <input
                id="a-slug"
                v-model="form.slug"
                type="text"
                maxlength="60"
                placeholder="kirillov"
                aria-describedby="a-slug-hint"
              />
              <span id="a-slug-hint" class="adm-note">
                Латиница, цифры и дефис; один на все языки. Изменить — старые ссылки перестанут
                работать
              </span>
            </div>
          </section>

          <section class="adm-panel" aria-labelledby="p-pub">
            <h2 id="p-pub" class="adm-panel__title" style="margin-bottom: 14px">Показывать на</h2>
            <label
              v-for="(l, n) in L"
              :key="l"
              class="adm-check"
              :style="{ marginTop: n ? '8px' : '0' }"
            >
              <input v-model="form.locales" type="checkbox" :value="l" />
              {{ { et: 'эстонском', en: 'английском', ru: 'русском' }[l] }}
              <span v-if="!form.name[l].trim()" class="adm-note"
                >— перевода нет, покажем другой язык</span
              >
            </label>
            <p class="adm-note" style="margin-top: 10px">
              Выключен язык — автора нет в «Музее» на этом языке, его страница не открывается
            </p>
            <p v-if="canEdit && authorId !== null" style="margin-top: 16px; text-align: center">
              <button class="adm-link-btn adm-danger" type="button" @click="remove">
                Удалить автора
              </button>
            </p>
          </section>
        </aside>
      </div>
    </fieldset>
  </form>
</template>
