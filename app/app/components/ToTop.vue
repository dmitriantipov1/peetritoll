<script setup lang="ts">
// Кнопка «Наверх» (14.12.2026, заказчица): на всех страницах сайта, появляется, когда страницу прокрутили
// примерно на экран, плавно поднимает к началу (при «уменьшить движение» — сразу). Вид — .to-top в style.css,
// как в прототипе (js/main.js)
const { t } = useI18n()
const shown = ref(false)

function update() {
  shown.value = window.scrollY > window.innerHeight * 0.8
}
function toTop() {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })
  // Фокус — на начало страницы, чтобы с клавиатуры не остаться внизу
  document.querySelector<HTMLElement>('.header__logo')?.focus({ preventScroll: true })
}
onMounted(() => {
  update()
  window.addEventListener('scroll', update, { passive: true })
})
onBeforeUnmount(() => window.removeEventListener('scroll', update))
</script>

<template>
  <button class="to-top" :class="{ 'is-shown': shown }" type="button" :aria-label="t('toTop')" @click="toTop">
    <span class="to-top__arrow" aria-hidden="true" />
  </button>
</template>
