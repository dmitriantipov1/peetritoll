<script setup lang="ts">
// Заголовок раздела: надзаголовок, номер золотом и название, ссылка справа, линия снизу.
// Классы .section-head из прототипа.
defineProps<{
  title: string
  num?: string
  crumb?: string
  more?: { to: string; label: string }
  /** Длинное название — в одну строку на широком экране, мельче (.section-head__title--long) */
  long?: boolean
  /** Название средней длины — тоже в одну строку, шрифт чуть меньше обычного (.section-head__title--mid) */
  mid?: boolean
}>()
</script>

<template>
  <header class="section-head">
    <p v-if="crumb" class="section-head__crumb">{{ crumb }}</p>
    <h2
      class="section-head__title"
      :class="{ 'section-head__title--long': long, 'section-head__title--mid': mid }"
    >
      <span v-if="num" class="section-head__num">{{ num }}</span> {{ title }}
    </h2>
    <NuxtLink v-if="more" class="section-head__more" :to="more.to">{{ more.label }}</NuxtLink>
  </header>
</template>
