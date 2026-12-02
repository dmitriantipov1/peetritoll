<script setup lang="ts">
// Баннер согласия на cookies (8.9, 02.12.2026) — как в прототипе (js/main.js, .consent).
// Внизу экрана, сайт не закрывает; две кнопки одного веса — отказаться так же легко, как
// согласиться. Без ID GA (разработка) баннера нет: соглашаться не на что.
const { t } = useI18n()
const localePath = useLocalePath()
const { open, choose } = useConsent()
const gaId = useRuntimeConfig().public.gaId
</script>

<template>
  <Transition name="consent">
    <section v-if="gaId && open" class="consent is-open" :aria-label="t('consent.label')">
      <div class="container consent__inner">
        <div class="consent__text">
          <p class="consent__title">{{ t('consent.title') }}</p>
          <p>
            {{ t('consent.text') }}
            <NuxtLink :to="localePath('/cookies')">{{ t('consent.more') }}</NuxtLink>
          </p>
        </div>
        <div class="consent__actions">
          <button class="btn btn--sm" type="button" @click="choose('all')">
            {{ t('consent.accept') }}
          </button>
          <button class="btn btn--sm" type="button" @click="choose('necessary')">
            {{ t('consent.necessary') }}
          </button>
        </div>
      </div>
    </section>
  </Transition>
</template>
