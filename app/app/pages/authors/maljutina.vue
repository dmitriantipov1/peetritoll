<script setup lang="ts">
// Галина Малютина (author-maljutina.html прототипа, по текстам заказчицы 01.12.2026) — своя страница;
// остальные авторы — пока шаблон authors/[slug].vue. 01 о ней с цитатой под портретом, 02 «Байки» —
// справа обложка и отрывки, 03 видео «История славного города Палдиски», 04 «Поэзия» — стихи в записи,
// 05 две плитки, 06 её книги. Записи — на YouTube (VideoTracks, YoutubeVideo), список — app/utils/museum.ts.
import type { VideoTrack } from '~/components/VideoTracks.vue'

const { t, te, locale } = useI18n()
const localePath = useLocalePath()

const author = museumAuthors.find((a) => a.slug === 'maljutina')!
const name = computed(() => t('museum.authors.items.maljutina.name'))
useSeo(() => ({ title: name.value, description: t('seo.maljutina') }))

// Раздел «Музей» выключен в настройках сайта — страницы нет
const { error: sectionOff } = await useFetch('/api/site/museum', { query: { locale } })
if (sectionOff.value?.statusCode === 404) {
  throw createError({ statusCode: 404, statusMessage: 'Page not found', fatal: true })
}

const m = 'author.maljutina'
const excerpts = computed<VideoTrack[]>(() =>
  maljutinaExcerpts.map((x) => ({
    title: t(`${m}.bajki.excerpts.${x.key}`),
    meta: t(`${m}.bajki.meta`),
    youtube: x.youtube,
  })),
)
const poems = computed<VideoTrack[]>(() =>
  maljutinaPoems.map((p) => ({
    title: te(`${m}.poetry.items.${p.key}`)
      ? t(`${m}.poetry.items.${p.key}`)
      : t(`${m}.poetry.placeholder`),
    meta: t(p.youtube ? `${m}.poetry.metaReady` : `${m}.poetry.meta`),
    youtube: p.youtube,
  })),
)
const books = museumBooks.filter((b) => (maljutinaBookKeys as readonly string[]).includes(b.key))
const bajkiCover = museumBooks.find((b) => b.key === 'bajki')!.cover
</script>

<template>
  <div>
    <section class="page-hero">
      <img class="hero__bg" src="/images/restaurant-hall.jpg" alt="" />
      <div class="container page-hero__content">
        <p class="page-hero__crumb">
          <NuxtLink :to="localePath('/')">{{ t('nav.home') }}</NuxtLink> /
          <NuxtLink :to="localePath('/museum')">{{ t('nav.museum') }}</NuxtLink> /
          <NuxtLink :to="localePath('/museum') + '#avtory'">{{
            t('museum.authors.title')
          }}</NuxtLink>
          / {{ name }}
        </p>
        <!-- Тексты баннера — заказчица, 02.12.2026; имя — в крошках и в 01 -->
        <h1 class="page-hero__title">{{ t(`${m}.hero.title`) }}</h1>
        <p class="page-hero__lead">{{ t(`${m}.hero.lead`) }}</p>
      </div>
    </section>

    <!-- 01 Галина Малютина -->
    <section id="ob-avtore" class="section section--bg1">
      <div class="container">
        <SectionHead
          num="01"
          :crumb="t(`${m}.about.crumb`)"
          :title="t(`${m}.about.title`)"
          :more="{ to: localePath('/museum') + '#avtory', label: t('author.all') }"
        />
        <!-- Портрет слева в треть ширины, как аудиогид на «Услугах» (заказчица, 02.12.2026) -->
        <div class="story story--reverse story--third">
          <div class="story__text">
            <h3 class="intro__title">{{ t(`${m}.about.lead`) }}</h3>
            <p>{{ t(`${m}.about.p1`) }}</p>
            <p>{{ t(`${m}.about.p2`) }}</p>
            <p>{{ t(`${m}.about.p3`) }}</p>
          </div>
          <figure class="story__media">
            <PhotoFrame :src="author.photo" :alt="name" />
            <figcaption class="quote story__quote">
              {{ t(`${m}.about.quote1`) }}<br /><span class="quote__indent">{{
                t(`${m}.about.quote2`)
              }}</span>
            </figcaption>
          </figure>
        </div>
      </div>
    </section>

    <!-- 02 От правдивых баек до проникновенных стихов: справа обложка и отрывки; название в одну строку,
         текст на всю колонку (заказчица, 02.12.2026) -->
    <section id="bajki" class="section section--bg2">
      <div class="container">
        <SectionHead
          num="02"
          long
          :title="t(`${m}.bajki.title`)"
          :more="{ to: '#knigi', label: t(`${m}.bajki.buy`) }"
        />
        <div class="story story--aside story--wide-text">
          <div class="story__text">
            <h3 class="intro__title">{{ t(`${m}.bajki.lead`) }}</h3>
            <p>{{ t(`${m}.bajki.p1`) }}</p>
            <p>{{ t(`${m}.bajki.p2`) }}</p>
            <p>{{ t(`${m}.bajki.p3`) }}</p>
            <div class="note story__note story__note--mid">
              <i18n-t :keypath="`${m}.bajki.note`" tag="p" scope="global">
                <template #link>
                  <NuxtLink :to="localePath('/contacts') + '#napisat'">{{
                    t(`${m}.bajki.noteLink`)
                  }}</NuxtLink>
                </template>
              </i18n-t>
            </div>
          </div>
          <div class="story__media">
            <p class="h4">{{ t(`${m}.bajki.listen`) }}</p>
            <VideoTracks :tracks="excerpts">
              <div class="tracks__book">
                <img
                  :src="bajkiCover"
                  :alt="t('museum.books.cover', { title: t('museum.books.items.bajki.title') })"
                  loading="lazy"
                />
                <p>
                  {{ t(`${m}.bajki.audiobook`) }}<br /><span>{{ t(`${m}.bajki.reader`) }}</span>
                </p>
              </div>
            </VideoTracks>
          </div>
        </div>
      </div>
    </section>

    <!-- 03 История города: заставка ролика, по нажатию — проигрыватель -->
    <section id="istoriya" class="section section--bg1">
      <div class="container">
        <SectionHead num="03" :crumb="t(`${m}.history.crumb`)" :title="t(`${m}.history.title`)" />
        <div class="story">
          <div class="story__text">
            <h3 class="intro__title">{{ t(`${m}.history.lead`) }}</h3>
            <p>{{ t(`${m}.history.p1`) }}</p>
            <p>{{ t(`${m}.history.p2`) }}</p>
          </div>
          <div class="story__media">
            <YoutubeVideo :id="maljutinaHistoryVideo" :title="t(`${m}.history.video`)" />
          </div>
        </div>
      </div>
    </section>

    <!-- 04 Поэзия: десять стихов в записи, на широком экране в две колонки -->
    <section id="poeziya" class="section section--bg2">
      <div class="container">
        <SectionHead num="04" :crumb="t(`${m}.poetry.crumb`)" :title="t(`${m}.poetry.title`)" />
        <div class="intro intro--single intro--wide">
          <h3 class="intro__title">{{ t(`${m}.poetry.lead`) }}</h3>
          <p>{{ t(`${m}.poetry.text`) }}</p>
        </div>
        <p class="h4 tracks__head">{{ t(`${m}.poetry.listen`) }}</p>
        <VideoTracks :tracks="poems" cols />
      </div>
    </section>

    <!-- 05 Песни и стихи на заказ: две плитки, как «Архивы и документы» в «Музее» -->
    <section id="na-zakaz" class="section section--bg1">
      <div class="container">
        <SectionHead num="05" :crumb="t(`${m}.special.crumb`)" :title="t(`${m}.special.title`)" />
        <div class="intro intro--single intro--wide">
          <p>{{ t(`${m}.special.text`) }}</p>
        </div>
        <ul class="grid-2">
          <li class="tile">
            <h4 class="tile__title">{{ t(`${m}.special.songs.title`) }}</h4>
            <p class="tile__text">{{ t(`${m}.special.songs.text`) }}</p>
            <!-- Кнопка «Послушать» (заказчица, 02.12.2026): записи пока нет — неактивна -->
            <p class="tile__action">
              <button
                class="btn btn--sm"
                type="button"
                disabled
                :title="t(`${m}.special.songs.soon`)"
              >
                {{ t(`${m}.special.songs.listen`) }}
              </button>
            </p>
          </li>
          <li class="tile">
            <h4 class="tile__title">{{ t(`${m}.special.order.title`) }}</h4>
            <p class="tile__text">{{ t(`${m}.special.order.p1`) }}</p>
            <p class="tile__text">{{ t(`${m}.special.order.p2`) }}</p>
          </li>
        </ul>
      </div>
    </section>

    <!-- 06 Книги — как книги издательства в «Музее» -->
    <section id="knigi" class="section section--shop">
      <div class="container">
        <SectionHead
          num="06"
          :crumb="t('museum.books.crumb')"
          :title="t(`${m}.books.title`)"
          :more="{ to: 'https://peetritoll.sumupstore.com/tooted', label: t('museum.books.all') }"
        />
        <ul class="products">
          <li v-for="b in books" :key="b.key" class="product">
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
  </div>
</template>
