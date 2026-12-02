<script setup lang="ts">
// Записи на YouTube списком, в виде фрагментов аудиогида (.tracks, страница Галины Малютиной,
// 01.12.2026): по нажатию — окно с проигрывателем; закрыли окно — проигрыватель убираем, звук стихает.
// Записи ещё нет (youtube: null) — кнопка неактивна. Над списком — слот (обложка книги).
export interface VideoTrack {
  title: string
  meta: string
  youtube: string | null
}

defineProps<{
  tracks: VideoTrack[]
  /** На широком экране — две колонки, по порядку сверху вниз */
  cols?: boolean
}>()

const { t } = useI18n()
const { $track } = useNuxtApp()
const dialog = ref<HTMLDialogElement | null>(null)
const current = ref<VideoTrack | null>(null)

function open(track: VideoTrack) {
  current.value = track
  dialog.value?.showModal()
  // GA (8.9): запустили запись
  $track('video_start', { video_title: track.title, video_id: track.youtube })
}

function onClick(e: MouseEvent) {
  if (e.target === dialog.value) dialog.value?.close()
}
</script>

<template>
  <div class="tracks" :class="{ 'tracks--cols': cols }">
    <slot />
    <ul class="tracks__list">
      <li v-for="(track, i) in tracks" :key="i" class="track">
        <button
          class="track__play"
          type="button"
          :disabled="!track.youtube"
          :aria-label="
            track.youtube
              ? t('author.video.watch', { title: track.title })
              : t('author.video.soon', { title: track.title })
          "
          @click="open(track)"
        >
          <span class="track__icon" aria-hidden="true" />
        </button>
        <div class="track__body">
          <p class="track__title">{{ track.title }}</p>
          <p class="track__meta">{{ track.meta }}</p>
        </div>
        <span class="track__num" aria-hidden="true">{{ String(i + 1).padStart(2, '0') }}</span>
      </li>
    </ul>

    <dialog
      ref="dialog"
      class="lightbox lightbox--video"
      :aria-label="current?.title"
      @click="onClick"
      @close="current = null"
    >
      <figure v-if="current?.youtube" class="lightbox__figure">
        <div class="lightbox__video">
          <iframe
            :src="youtubeEmbed(current.youtube)"
            :title="current.title"
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowfullscreen
          />
        </div>
        <figcaption class="lightbox__caption">
          <p class="lightbox__name">{{ current.title }}</p>
          <a
            class="link-caps"
            :href="youtubeWatch(current.youtube)"
            target="_blank"
            rel="noopener"
            >{{ t('author.video.onYoutube') }}</a
          >
        </figcaption>
      </figure>
    </dialog>
  </div>
</template>
