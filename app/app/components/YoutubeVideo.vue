<script setup lang="ts">
// Видео YouTube в золотой рамке (.video, как в прототипе): заставка с кнопкой, по нажатию
// на её месте проигрыватель. Кадр 16:9 всегда — это видео, не фото
defineProps<{ id: string; title: string }>()

const { t } = useI18n()
const playing = ref(false)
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
      @click="playing = true"
    >
      <img :src="youtubePoster(id)" alt="" loading="lazy" />
      <span class="video__icon" aria-hidden="true" />
    </button>
  </div>
</template>
