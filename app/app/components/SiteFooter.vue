<script setup lang="ts">
// Подвал сайта. Разметка и классы — из прототипа (index.html).
// Часы, адрес, телефон, почта и соцсети — из админки «Контакты и часы» (тот же запрос,
// что у страницы «Контакты»). Пустые ссылки соцсетей не показываем (8.3).
import { phoneDigits } from '#shared/site-contacts'

const { t } = useI18n()
const localePath = useLocalePath()
// «Настройки cookies» — снова открыть баннер согласия (8.9); без GA не нужны
const { reopen } = useConsent()
const gaId = useRuntimeConfig().public.gaId
const year = new Date().getFullYear()

const { data: c } = await useSiteContacts()
// «Условия продажи» — только при включённом магазине; пока ответа нет — показываем
const { data: shown } = useSiteNav()

// Компания в подвале (24.12.2026): ресторан и всё меню — Peetri Catering OÜ, остальные страницы — MTÜ
const restaurantPages = ['restaurant', 'menu', 'banquet', 'group', 'lunch']
const route = useRoute()
const routeBaseName = useRouteBaseName()
const seller = computed(() =>
  restaurantPages.includes(String(routeBaseName(route) ?? '')) ? 'sellerRestaurant' : 'seller',
)

const social = useSocialLinks(() => c.value)
</script>

<template>
  <footer id="kontakty" class="footer">
    <div class="container footer__inner">
      <img
        class="footer__logo"
        src="/images/footer.png"
        alt="Peetri Toll, 1716"
        width="980"
        height="241"
        loading="lazy"
      />

      <address v-if="c" class="footer__contacts">
        <p>{{ c.hoursLine }}</p>
        <p v-if="c.address">{{ c.address }}</p>
        <p v-if="c.phone">
          <a :href="`tel:${phoneDigits(c.phone)}`">{{ c.phone }}</a>
        </p>
        <p v-if="c.email">
          <a :href="`mailto:${c.email}`">{{ c.email }}</a>
        </p>
      </address>
    </div>

    <div class="footer__bottom">
      <div class="container footer__bottom-inner">
        <p class="footer__legal">
          <NuxtLink :to="localePath('/privacy')">{{ t('footer.privacy') }}</NuxtLink> ·
          <NuxtLink :to="localePath('/cookies')">{{ t('footer.cookies') }}</NuxtLink>
          <template v-if="shown?.shop !== false">
            ·
            <NuxtLink :to="localePath('/terms')">{{ t('footer.terms') }}</NuxtLink>
          </template>
          <template v-if="gaId">
            ·
            <button class="footer__link" type="button" @click="reopen()">
              {{ t('footer.cookieSettings') }}
            </button>
          </template>
        </p>
        <p class="footer__company">
          <span>© {{ year }} Tavern Peetri Toll</span>
          {{ ' ' }}
          <span class="footer__seller">{{ t(`footer.${seller}`) }}</span>
        </p>
        <ul class="social">
          <li v-for="item in social" :key="item.label">
            <a
              class="social__link"
              :href="item.href"
              target="_blank"
              rel="noopener"
              :aria-label="item.label"
              :title="item.label"
            >
              <SocialIcon :name="item.label" />
            </a>
          </li>
        </ul>
      </div>
    </div>
  </footer>
</template>
