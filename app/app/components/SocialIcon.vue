<script setup lang="ts">
// Значки соцсетей в подвале (26.12.2026) — те же рисунки, что в подвале прототипа. Название — у ссылки
export type SocialName = 'Facebook' | 'Instagram' | 'Google' | 'TripAdvisor' | 'Foursquare'
defineProps<{ name: SocialName }>()

const icons: Record<SocialName, string> = {
  Facebook:
    '<path fill="currentColor" d="M14 9V7.2c0-.8.4-1.2 1.3-1.2H17V3h-2.6C11.6 3 10.4 4.6 10.4 6.9V9H8v3h2.4v9H14v-9h2.5l.5-3z"/>',
  Instagram:
    '<g fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3.5" y="3.5" width="17" height="17" rx="4.5"/><circle cx="12" cy="12" r="3.9"/></g><circle cx="16.8" cy="7.2" r="1.2" fill="currentColor"/>',
  Google:
    '<path fill="currentColor" transform="translate(2.4 2.4) scale(.8)" d="M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z"/>',
  TripAdvisor:
    '<g fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="6.8" cy="13" r="4.3"/><circle cx="17.2" cy="13" r="4.3"/><path d="M2 8h3.2C7 6.7 9.3 6 12 6s5 .7 6.8 2H22M10.3 16.3 12 18.5l1.7-2.2"/></g><circle cx="6.8" cy="13" r="1.5" fill="currentColor"/><circle cx="17.2" cy="13" r="1.5" fill="currentColor"/>',
  Foursquare:
    '<path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" d="M17 3.5H7.5a1 1 0 0 0-1 1V20.5l5.3-6h3.4a1 1 0 0 0 1-.8L18 4.7a1 1 0 0 0-1-1.2zM10 7.5h4.5M10 11h3.5"/>',
}
</script>

<template>
  <!-- eslint-disable-next-line vue/no-v-html -- рисунки из списка выше, не от людей -->
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" v-html="icons[name]" />
</template>
