<script setup lang="ts">
// Видео YouTube в золотой рамке (.video, как в прототипе): заставка с кнопкой, по нажатию
// на её месте проигрыватель. Кадр 16:9 всегда — это видео, не фото
const props = defineProps<{ id: string; title: string }>()

const { t } = useI18n()
const { $track } = useNuxtApp()
const playing = ref(false)

function play() {
  playing.value = true
  // GA (8.9): запустили видео
  $track('video_start', { video_title: props.title, video_id: props.id })
}
</script>

<template>
  <div class="photo__frame video">
    <iframe
      v-if="playing"
      :src="youtubeEmbed(id)"
      :title="title"
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
      allowfullscreen
    />
    <button
      v-else
      class="video__play"
      type="button"
      :aria-label="t('author.video.watch', { title })"
      @click="play"
    >
      <img :src="youtubePoster(id)" alt="" loading="lazy" />
      <span class="video__icon" aria-hidden="true" />
    </button>
  </div>
</template>
