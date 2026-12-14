<script setup lang="ts">
// Письмо рассылки (8.2, этап 5, слой 3): тема, текст и кнопка на трёх языках; кто получит;
// просмотр как в почте; пробное письмо себе. Новое (newsletter = null) или существующее.
// Отправленное — только смотреть. «Отправить подписчикам» и журнал отправки — слой 4.
import { contentLocales, type ContentLocale } from '#shared/locales'
import {
  newsletterLocaleFor,
  newsletterLocales,
  newsletterSendStatusNames,
  newsletterStatusNames,
  newsletterTitle,
  type AdminNewsletter,
  type AdminNewsletterSend,
  type NewsletterSendCounts,
  type NewsletterAudience,
  type NewsletterContent,
} from '#shared/newsletters'

const props = defineProps<{
  newsletter: AdminNewsletter | null
  audience: NewsletterAudience
}>()
const emit = defineEmits<{ saved: [] }>()

const { can } = useAdminUser()
const base = '/admin/newsletters'
const isDraft = computed(() => !props.newsletter || props.newsletter.status === 'draft')
const canEdit = computed(() => can('newsletter', 'edit') && isDraft.value)

const empty = (): NewsletterContent => ({ subject: '', body: '', buttonLabel: '', buttonUrl: '' })
const form = reactive(
  Object.fromEntries(
    contentLocales.map((l) => [l, { ...empty(), ...props.newsletter?.content[l] }]),
  ) as Record<ContentLocale, NewsletterContent>,
)
const saved = ref(JSON.stringify(form))
const dirty = computed(() => JSON.stringify(form) !== saved.value)
const lang = ref<ContentLocale>('ru')

const error = ref('')
const notice = ref('')
const saving = ref(false)

// ---------- Кто получит ----------

const ready = computed(() => newsletterLocales(form))
const total = computed(() => contentLocales.reduce((n, l) => n + props.audience[l], 0))
/** На каком языке получат подписчики с этим языком: свой, иначе эстонский, null — никак */
const gets = (l: ContentLocale) => newsletterLocaleFor(form, l)
const toSend = computed(() =>
  contentLocales.filter((l) => gets(l)).reduce((n, l) => n + props.audience[l], 0),
)
const left = computed(() =>
  contentLocales.filter((l) => !gets(l)).reduce((n, l) => n + props.audience[l], 0),
)

// ---------- Сохранение ----------

async function save() {
  error.value = ''
  notice.value = ''
  const body = {
    content: Object.fromEntries(contentLocales.map((l) => [l, form[l]])),
  }
  saving.value = true
  try {
    if (!props.newsletter) {
      const { id } = await $fetch<{ id: number }>(base.replace('/admin', '/api/admin'), {
        method: 'POST',
        body,
      })
      await navigateTo(`${base}/${id}`)
    } else {
      await $fetch<unknown>(`/api/admin/newsletters/${props.newsletter.id}`, {
        method: 'PUT',
        body,
      })
      saved.value = JSON.stringify(form)
      notice.value = 'Сохранено'
      emit('saved')
    }
  } catch (e) {
    error.value = apiErrorMessage(e, 'Не удалось сохранить. Попробуйте ещё раз.')
  } finally {
    saving.value = false
  }
}

async function remove() {
  if (!props.newsletter) return
  if (!confirm(`Удалить черновик «${newsletterTitle(form)}»?`)) return
  try {
    await $fetch<unknown>(`/api/admin/newsletters/${props.newsletter.id}`, { method: 'DELETE' })
    await navigateTo(base)
  } catch (e) {
    error.value = apiErrorMessage(e, 'Не удалось удалить. Попробуйте ещё раз.')
  }
}

// ---------- Отправка подписчикам ----------

const sending = ref(false)
async function sendAll() {
  if (!props.newsletter) return
  if (
    !confirm(
      `Отправить письмо «${newsletterTitle(form)}» подписчикам: ${toSend.value}?\n\n` +
        'Письма уйдут очередью в течение нескольких минут. Изменить письмо потом будет нельзя.',
    )
  )
    return
  error.value = ''
  notice.value = ''
  sending.value = true
  try {
    await $fetch<unknown>(`/api/admin/newsletters/${props.newsletter.id}/send`, { method: 'POST' })
    emit('saved')
  } catch (e) {
    error.value = apiErrorMessage(e, 'Не удалось начать отправку. Попробуйте ещё раз.')
  } finally {
    sending.value = false
  }
}

// Журнал: пока письмо отправляется — обновляем раз в 5 секунд
const journal = ref<{ sends: AdminNewsletterSend[]; counts: NewsletterSendCounts } | null>(null)
async function loadJournal() {
  if (!props.newsletter || props.newsletter.status === 'draft') return
  const res = await $fetch<{ sends: AdminNewsletterSend[]; counts: NewsletterSendCounts }>(
    `/api/admin/newsletters/${props.newsletter.id}/sends` as string,
  )
  journal.value = res
  if (props.newsletter.status === 'sending' && !res.counts.queued) emit('saved')
}
let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  loadJournal()
  if (props.newsletter?.status === 'sending') timer = setInterval(loadJournal, 5000)
})
onBeforeUnmount(() => clearInterval(timer))

const retrying = ref(false)
async function retry() {
  if (!props.newsletter) return
  retrying.value = true
  error.value = ''
  try {
    await $fetch<unknown>(`/api/admin/newsletters/${props.newsletter.id}/retry`, { method: 'POST' })
    emit('saved')
  } catch (e) {
    error.value = apiErrorMessage(e, 'Не удалось. Попробуйте ещё раз.')
  } finally {
    retrying.value = false
  }
}
const sentTime = (iso: string | null) =>
  iso
    ? new Intl.DateTimeFormat('ru-RU', {
        timeZone: 'Europe/Tallinn',
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(iso))
    : ''

// ---------- Просмотр и пробное письмо ----------

const preview = ref<{ subject: string; html: string } | null>(null)
const previewing = ref(false)

async function showPreview() {
  error.value = ''
  previewing.value = true
  try {
    preview.value = await $fetch<{ subject: string; html: string }>(
      '/api/admin/newsletters/preview',
      { method: 'POST', body: { locale: lang.value, content: form[lang.value] } },
    )
  } catch (e) {
    error.value = apiErrorMessage(e, 'Не удалось показать письмо.')
  } finally {
    previewing.value = false
  }
}
// Другой язык или правка — старый просмотр уже не про то письмо
watch([lang, () => JSON.stringify(form)], () => (preview.value = null))

const testing = ref(false)
async function sendTest() {
  if (!props.newsletter) return
  error.value = ''
  notice.value = ''
  testing.value = true
  try {
    const { to } = await $fetch<{ to: string }>(
      `/api/admin/newsletters/${props.newsletter.id}/test`,
      { method: 'POST', body: { locale: lang.value } },
    )
    notice.value = `Пробное письмо (${lang.value.toUpperCase()}) отправлено на ${to}`
  } catch (e) {
    error.value = apiErrorMessage(e, 'Не удалось отправить. Попробуйте ещё раз.')
  } finally {
    testing.value = false
  }
}
</script>

<template>
  <form @submit.prevent="save">
    <header class="adm-top">
      <div>
        <NuxtLink class="adm-back" :to="base">← Рассылка</NuxtLink>
        <h1 class="adm-top__title">
          {{ newsletter ? newsletterTitle(form) : 'Новое письмо' }}
        </h1>
      </div>
      <div v-if="canEdit" class="adm-top__actions">
        <NuxtLink class="btn btn--sm" :to="base">Отмена</NuxtLink>
        <button class="btn btn--solid btn--sm" type="submit" :disabled="saving">
          {{ saving ? 'Сохраняем…' : 'Сохранить черновик' }}
        </button>
      </div>
    </header>

    <p v-if="newsletter && !isDraft" class="adm-alert" role="note">
      {{ newsletterStatusNames[newsletter.status] }} — письмо можно только смотреть.
    </p>
    <p v-else-if="!can('newsletter', 'edit')" class="adm-alert" role="note">
      У вас право только смотреть рассылку.
    </p>
    <p v-if="error" class="adm-alert" role="alert">{{ error }}</p>
    <p v-if="notice" class="adm-alert" role="status">{{ notice }}</p>

    <div class="adm-layout">
      <div class="adm-stack">
        <section class="adm-panel" aria-labelledby="p-letter">
          <div class="adm-panel__head">
            <h2 id="p-letter" class="adm-panel__title">Письмо</h2>
            <p class="adm-panel__hint">
              Подписчик получит письмо на своём языке. Нет текста на его языке — получит эстонский
            </p>
          </div>
          <div class="adm-lang-tabs" role="tablist" aria-label="Язык">
            <button
              v-for="l in contentLocales"
              :key="l"
              type="button"
              role="tab"
              :aria-selected="lang === l"
              :class="{ 'is-untranslated': !ready.includes(l) }"
              @click="lang = l"
            >
              {{ l.toUpperCase() }}
            </button>
          </div>
          <fieldset :disabled="!canEdit" style="border: 0; padding: 0; margin: 0; min-width: 0">
            <div class="adm-stack" style="gap: 16px">
              <div class="field">
                <label for="n-subject">Тема ({{ lang.toUpperCase() }})</label>
                <input
                  id="n-subject"
                  v-model="form[lang].subject"
                  type="text"
                  maxlength="150"
                  aria-describedby="n-subject-hint"
                />
                <span id="n-subject-hint" class="adm-note">
                  Она же крупный заголовок в письме. Над ним — «Здравствуйте!»
                </span>
              </div>
              <div class="field">
                <label for="n-body">Текст ({{ lang.toUpperCase() }})</label>
                <textarea
                  id="n-body"
                  v-model="form[lang].body"
                  rows="12"
                  maxlength="10000"
                  aria-describedby="n-body-hint"
                />
                <span id="n-body-hint" class="adm-note">
                  Пустая строка — новый абзац. Внизу письма сами добавятся «почему пришло» и
                  «Отписаться»
                </span>
              </div>
              <div class="adm-grid-2">
                <div class="field">
                  <label for="n-btn">Кнопка — надпись</label>
                  <input
                    id="n-btn"
                    v-model="form[lang].buttonLabel"
                    type="text"
                    maxlength="40"
                    placeholder="Записаться"
                  />
                </div>
                <div class="field">
                  <label for="n-url">Кнопка — ссылка</label>
                  <input
                    id="n-url"
                    v-model="form[lang].buttonUrl"
                    type="url"
                    maxlength="500"
                    placeholder="https://peetritoll.ee/…"
                  />
                </div>
              </div>
              <p class="adm-note" style="margin: -6px 0 0">
                Без кнопки — оставьте оба поля пустыми
              </p>
            </div>
          </fieldset>
        </section>

        <section v-if="journal" class="adm-panel" aria-labelledby="p-journal">
          <div class="adm-panel__head">
            <h2 id="p-journal" class="adm-panel__title">Отправка</h2>
            <p class="adm-panel__hint">
              <template v-if="newsletter?.status === 'sending'">
                Письма уходят очередью, страница обновляется сама
              </template>
              <template v-else>Отправлено {{ sentTime(newsletter?.sentAt ?? null) }}</template>
            </p>
          </div>
          <p class="adm-note">
            Ушло: {{ journal.counts.sent }} · в очереди: {{ journal.counts.queued }} · не ушло:
            {{ journal.counts.failed }} · пропущено: {{ journal.counts.skipped }}
          </p>
          <div v-if="journal.counts.failed && can('newsletter', 'edit')" class="adm-actions">
            <button class="btn btn--sm" type="button" :disabled="retrying" @click="retry">
              Повторить неудачные · {{ journal.counts.failed }}
            </button>
          </div>
          <div class="adm-table-wrap" style="margin-top: 12px">
            <table class="adm-table">
              <thead>
                <tr>
                  <th scope="col">E-mail</th>
                  <th scope="col">Язык</th>
                  <th scope="col">Итог</th>
                  <th scope="col">Когда / почему</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="r in journal.sends" :key="r.id">
                  <td>
                    <NuxtLink v-if="r.leadId" :to="`/admin/leads/${r.leadId}`">{{
                      r.email
                    }}</NuxtLink>
                    <template v-else>{{ r.email }}</template>
                  </td>
                  <td>{{ r.locale.toUpperCase() }}</td>
                  <td :class="{ 'adm-danger': r.status === 'failed' }">
                    {{ newsletterSendStatusNames[r.status] }}
                  </td>
                  <td>{{ r.error ?? sentTime(r.sentAt) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section class="adm-panel" aria-labelledby="p-preview">
          <div class="adm-panel__head">
            <h2 id="p-preview" class="adm-panel__title">Как придёт</h2>
            <p class="adm-panel__hint">
              Письмо на {{ lang.toUpperCase() }}, как его увидит подписчик
            </p>
          </div>
          <div class="adm-actions">
            <button
              class="btn btn--sm"
              type="button"
              :disabled="previewing || !form[lang].subject.trim()"
              @click="showPreview"
            >
              {{ previewing ? 'Собираем…' : `Показать письмо (${lang.toUpperCase()})` }}
            </button>
            <template v-if="newsletter && canEdit">
              <button
                class="btn btn--sm"
                type="button"
                :disabled="testing || dirty || !ready.includes(lang)"
                @click="sendTest"
              >
                {{ testing ? 'Отправляем…' : `Пробное письмо себе (${lang.toUpperCase()})` }}
              </button>
              <span v-if="dirty" class="adm-note">Сначала сохраните черновик</span>
            </template>
          </div>
          <template v-if="preview">
            <p class="adm-note" style="margin-top: 12px">Тема: {{ preview.subject }}</p>
            <iframe
              class="adm-mail-preview"
              :srcdoc="preview.html"
              title="Письмо, как его увидит подписчик"
              sandbox=""
            />
          </template>
        </section>
      </div>

      <aside class="adm-stack" aria-label="Кто получит">
        <section class="adm-panel" aria-labelledby="p-who">
          <h2 id="p-who" class="adm-panel__title" style="margin-bottom: 14px">Кто получит</h2>
          <table class="adm-table">
            <tbody>
              <tr v-for="l in contentLocales" :key="l">
                <th scope="row">{{ l.toUpperCase() }}</th>
                <td class="num">{{ audience[l] }}</td>
                <td>
                  <span v-if="gets(l) === l">письмо есть</span>
                  <span v-else-if="gets(l)">получат на {{ gets(l)!.toUpperCase() }}</span>
                  <span v-else class="adm-danger">нет текста</span>
                </td>
              </tr>
            </tbody>
          </table>
          <p class="adm-note" style="margin-top: 12px">
            Подписчиков всего: {{ total }}.
            <template v-if="left">
              <span class="adm-danger">Без письма останутся: {{ left }}</span> — добавьте текст на
              их языке или на эстонском.
            </template>
          </p>
          <div v-if="newsletter && canEdit" style="margin-top: 16px">
            <button
              class="btn btn--solid btn--sm"
              type="button"
              :disabled="sending || dirty || !toSend"
              style="width: 100%"
              @click="sendAll"
            >
              {{ sending ? 'Ставим в очередь…' : `Отправить подписчикам · ${toSend}` }}
            </button>
            <p v-if="dirty" class="adm-note" style="margin-top: 6px">Сначала сохраните черновик</p>
          </div>
          <p v-if="canEdit && newsletter" style="margin-top: 16px; text-align: center">
            <button class="adm-link-btn adm-danger" type="button" @click="remove">
              Удалить черновик
            </button>
          </p>
        </section>
      </aside>
    </div>
  </form>
</template>
