<script setup lang="ts">
// Фото по очереди с подписью (24.12.2026, «Музей», 01) — data-slides из js/main.js прототипа:
// наведение или фокус ставит смену на паузу, точки под фото — выбрать самому. Один слайд — точек и смены нет.
// При «уменьшить движение» сами не меняются, точки работают.
const props = defineProps<{
  slides: {
    key: string
    photo: string
    alt: string
    title: string
    focus?: string
  }[]
}>()

const SECONDS = 7
const { t } = useI18n()
const current = ref(0)
let timer: ReturnType<typeof setInterval> | undefined

function stop() {
  clearInterval(timer)
}
function play() {
  stop()
  if (props.slides.length < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  timer = setInterval(
    () => (current.value = (current.value + 1) % props.slides.length),
    SECONDS * 1000,
  )
}
function onFocusOut(e: FocusEvent) {
  if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node | null)) play()
}

onMounted(play)
onBeforeUnmount(stop)
</script>

<template>
  <div class="slides" @mouseenter="stop" @mouseleave="play" @focusin="stop" @focusout="onFocusOut">
    <ul class="slides__list">
      <li
        v-for="(s, i) in slides"
        :key="s.key"
        class="slides__item"
        :class="{ 'is-active': i === current }"
      >
        <PhotoFrame
          :src="s.photo"
          :alt="s.alt"
          :style="s.focus ? { '--focus': s.focus } : undefined"
        />
        <p class="slides__caption">
          <b class="slides__name">{{ s.title }}</b>
        </p>
      </li>
    </ul>
    <div v-if="slides.length > 1" class="slides__dots">
      <button
        v-for="(s, i) in slides"
        :key="s.key"
        type="button"
        class="slides__dot"
        :aria-label="t('museum.exhibition.showSlide', { name: s.title })"
        :aria-current="i === current"
        @click="current = i"
      />
    </div>
  </div>
</template>
