<script setup lang="ts">
// «Музей» (museum.html прототипа, перенесено 15.11.2026): выставка — с 24.12.2026 одним блоком,
// вместе с экспонатами и визитом; мероприятия (из базы — тот же блок, что на главной; раздел выключен —
// блока нет, номера сдвигаются), архивы, книги издательства (как в прототипе — со ссылками
// в SumUp-магазин), авторы — из админки «Авторы» (7.2, 04.12.2026). Тексты — в переводах (пока русские).
import type { SiteEvents } from '#shared/site-events'
import { ARCHIVE_SLUG } from '#shared/site-shop'
import type { SiteAuthorCard } from '#shared/authors'

const { t, locale } = useI18n()
const localePath = useLocalePath()

useSeo(() => ({ title: t('museum.title'), description: t('seo.museum') }))

// Раздел «Музей» выключен в настройках сайта — страницы нет
const { error: sectionOff } = await useFetch('/api/site/museum', { query: { locale } })
if (sectionOff.value?.statusCode === 404) {
  throw createError({ statusCode: 404, statusMessage: 'Page not found', fatal: true })
}

useVenueLd('museum')

const { data: events } = await useFetch<SiteEvents | null>('/api/site/events', {
  query: { locale },
  default: () => null,
})

// Авторы — из админки («Авторы», 7.2): порядок оттуда, только включённые на этом языке
const { data: authors } = await useFetch<SiteAuthorCard[]>('/api/site/authors', {
  query: { locale },
  default: () => [],
})

// Номера разделов по порядку показанных
const order = computed(() =>
  [
    'exhibition',
    events.value && 'events',
    'archives',
    'books',
    authors.value.length && 'authors',
  ].filter(Boolean),
)
// «Ознакомиться с архивом» — в категорию архива (ARCHIVE_SLUG), а пока в ней пусто — в магазин;
// магазин выключен — ссылки нет
const { data: nav } = await useSiteNav()
const archivePath = computed(
  () =>
    localePath('/shop') +
    (nav.value?.shopCategories.some((c) => c.slug === ARCHIVE_SLUG) ? `#${ARCHIVE_SLUG}` : ''),
)

const num = (key: string) => String(order.value.indexOf(key) + 1).padStart(2, '0')

const facts = ['ticket', 'labels', 'tour', 'hours'] as const

// Фото выставки по очереди; новое — строка здесь и подпись в переводах (museum.exhibition.slides)
const slidePhotos = [
  { key: 'swords', photo: '/images/exhibition-swords.jpg', focus: undefined },
  { key: 'giant', photo: '/images/weapons-3.jpg', focus: '50% 12%' },
] as const
const slides = computed(() =>
  slidePhotos.map((s) => ({
    ...s,
    title: t(`museum.exhibition.slides.${s.key}.title`),
    alt: t(`museum.exhibition.slides.${s.key}.alt`),
  })),
)
</script>

<template>
  <div>
    <PageHero
      :title="t('museum.title')"
      image="/images/weapons-2.jpg"
      :crumb="t('nav.museum')"
      :lead="t('museum.heroLead')"
    />

    <!-- Выставка -->
    <section id="vystavka" class="section section--bg1">
      <div class="container">
        <SectionHead
          :num="num('exhibition')"
          :crumb="t('museum.exhibition.crumb')"
          :title="t('museum.exhibition.title')"
        />
        <div class="story">
          <div class="story__text">
            <h3 class="intro__title">{{ t('museum.exhibition.lead') }}</h3>
            <p>{{ t('museum.exhibition.text') }}</p>
            <dl class="facts">
              <div v-for="f in facts" :key="f" class="facts__row">
                <dt>{{ t(`museum.exhibition.facts.${f}.title`) }}</dt>
                <dd>{{ t(`museum.exhibition.facts.${f}.text`) }}</dd>
              </div>
            </dl>
            <NuxtLink class="btn" :to="localePath('/services') + '#zayavka'">{{
              t('museum.orderTour')
            }}</NuxtLink>
          </div>
          <div class="story__media">
            <ExhibitSlides :slides="slides" />
            <p class="quote story__quote">{{ t('museum.exhibition.quote') }}</p>
            <div class="note story__note">
              <p class="note__title">{{ t('museum.exhibition.tempTitle') }}</p>
              <p>
                {{ t('museum.exhibition.tempText') }}
                <a v-if="events" href="#meropriyatiya">{{ t('museum.exhibition.tempLink') }}</a>
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Мероприятия — из базы -->
    <EventsBlock
      v-if="events"
      :events="events"
      :num="num('events')"
      more
      bg="section--bg4"
      no-intro
    />

    <!-- Архивы -->
    <section id="arhivy" class="section section--bg1">
      <div class="container">
        <SectionHead
          :num="num('archives')"
          :crumb="t('museum.archives.crumb')"
          :title="t('museum.archives.title')"
        />
        <div class="intro intro--single">
          <h3 class="intro__title">{{ t('museum.archives.lead') }}</h3>
          <p>{{ t('museum.archives.text1') }}</p>
          <p>{{ t('museum.archives.text2') }}</p>
        </div>
        <ul class="grid-2">
          <li v-for="a in ['photo', 'books'] as const" :key="a" class="tile">
            <h4 class="tile__title">{{ t(`museum.archives.${a}.title`) }}</h4>
            <p class="tile__text">{{ t(`museum.archives.${a}.text`) }}</p>
            <p v-if="nav?.shop" class="tile__action">
              <NuxtLink class="link-caps" :to="archivePath">{{
                t('museum.archives.look')
              }}</NuxtLink>
            </p>
          </li>
        </ul>
      </div>
    </section>

    <!-- Книги — как в прототипе, покупка в SumUp-магазине -->
    <section id="knigi" class="section section--shop">
      <div class="container">
        <SectionHead
          :num="num('books')"
          mid
          :crumb="t('museum.books.crumb')"
          :title="t('museum.books.title')"
          :more="{ to: 'https://peetritoll.sumupstore.com/tooted', label: t('museum.books.all') }"
        />
        <!-- Только автор и название, без пояснения курсивом (заказчица, 23.11.2026) -->
        <ul class="products">
          <li v-for="b in museumBooks" :key="b.key" class="product">
            <div class="product__img">
              <img
                :src="b.cover"
                :alt="t('museum.books.cover', { title: t(`museum.books.items.${b.key}.title`) })"
                loading="lazy"
              />
            </div>
            <div class="product__body">
              <p class="product__cat">{{ t(`museum.books.items.${b.key}.author`) }}</p>
              <h3 class="product__name">
                <a class="product__link" :href="b.url" target="_blank" rel="noopener">{{
                  t(`museum.books.items.${b.key}.title`)
                }}</a>
              </h3>
            </div>
            <div class="product__foot">
              <p class="product__price">{{ b.price }}</p>
              <a class="btn btn--sm" :href="b.url" target="_blank" rel="noopener">{{
                t('museum.books.buy')
              }}</a>
            </div>
          </li>
        </ul>
      </div>
    </section>

    <!-- Авторы — из админки; ни одного на этом языке — раздела нет -->
    <section v-if="authors.length" id="avtory" class="section section--bg1">
      <div class="container">
        <SectionHead
          :num="num('authors')"
          :crumb="t('museum.authors.crumb')"
          :title="t('museum.authors.title')"
        />
        <div class="intro intro--single">
          <h3 class="intro__title">{{ t('museum.authors.lead') }}</h3>
          <p>{{ t('museum.authors.text') }}</p>
        </div>
        <!-- Четыре автора карточками, как гиды на «Услугах»: фото, имя, профессия курсивом, «Подробнее»;
             описаний, цитаты и кнопки «Заказать экскурсию» внизу нет (заказчица, 23.11.2026) -->
        <ul class="guides" :aria-label="t('museum.authors.title')">
          <li v-for="a in authors" :key="a.slug" class="guide">
            <NuxtLink
              class="author__photo"
              :to="localePath(`/authors/${a.slug}`)"
              tabindex="-1"
              aria-hidden="true"
            >
              <PhotoFrame :src="a.photo?.url ?? a.legacyPhoto ?? ''" :alt="a.name" />
            </NuxtLink>
            <div class="guide__body">
              <h3 class="guide__name">{{ a.name }}</h3>
              <p class="guide__role">{{ a.role }}</p>
              <NuxtLink class="link-caps" :to="localePath(`/authors/${a.slug}`)">{{
                t('museum.authors.more')
              }}</NuxtLink>
            </div>
          </li>
        </ul>
      </div>
    </section>
  </div>
</template>
