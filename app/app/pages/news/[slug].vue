<script setup lang="ts">
// Новость (news-item.html прототипа). С 16.11.2026 — как обычные страницы: герой «Новости»,
// «01» — над заголовком дата, заголовок — название; слева «коротко» подзаголовком и текст
// из редактора, справа обложка, строка хэштегов (тема и свои из админки) и цитата по желанию;
// «02 Другие новости».
// Адрес — слаг на языке страницы; переключатель языков ведёт на адрес этой же новости.
import type { SiteNewsItem } from '#shared/site-news'
import { newsTopics } from '#shared/materials'
import type { ContentLocale } from '#shared/locales'
import { breadcrumbLd, newsArticleLd } from '#shared/schema-org'
import { SITE_NAME } from '#shared/seo'

const route = useRoute()
const { t, locale } = useI18n()
const localePath = useLocalePath()
const setI18nParams = useSetI18nParams()

const slug = computed(() => String(route.params.slug))
const { data: item, error } = await useFetch<SiteNewsItem>('/api/site/news/item', {
  query: { locale, slug },
})
if (error.value || !item.value) {
  throw createError({ statusCode: 404, statusMessage: 'Page not found', fatal: true })
}

setI18nParams(
  Object.fromEntries(Object.entries(item.value.slugs).map(([l, s]) => [l, { slug: s }])),
)
// В версии сайта, где новости нет, переключатель ведёт на список новостей
setLangFallback(Object.keys(item.value.slugs), (l) => localePath('/news', l))

useSeo(() => ({
  title: item.value?.title,
  seo: item.value?.seo,
  image: item.value?.cover,
  type: 'article',
}))
useJsonLd(({ base, url }) =>
  item.value
    ? [
        newsArticleLd(item.value, url, base),
        breadcrumbLd([
          { name: SITE_NAME, url: `${base}${localePath('/')}` },
          { name: t('nav.sub.about.news'), url: `${base}${localePath('/news')}` },
          { name: item.value.title, url },
        ]),
      ]
    : [],
)

const date = computed(() =>
  item.value
    ? new Intl.DateTimeFormat(locale.value, {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'Europe/Tallinn',
      })
        .format(new Date(item.value.publishedAt))
        .replace(/\s*г\.$/, '')
    : '',
)
// Обложка крупно по клику — окно галереи с одним фото, подпись — заголовок новости
const lightbox = ref<{ open: (id: number) => void } | null>(null)
const coverPhoto = computed(() =>
  item.value?.cover
    ? { id: 0, categoryId: 0, image: item.value.cover, caption: item.value.title }
    : null,
)
// Хэштеги под фото — ссылки (17.11.2026): сначала тема новости («#Мероприятия» → «Новости» с этой
// темой), потом свои из админки («#Палдиски» → новости с этим хэштегом), без повторов
const tags = computed(() => {
  if (!item.value) return []
  const topicKey = item.value.topic
  const topicName = topicKey
    ? newsTopics[topicKey][locale.value as ContentLocale].replace(/\s+/g, '')
    : null
  const own = item.value.tags.filter(
    (tag) => tag.toLowerCase() !== topicName?.toLowerCase(),
  )
  return [
    ...(topicKey && topicName
      ? [{ label: `#${topicName}`, to: localePath({ path: '/news', query: { topic: topicKey } }) }]
      : []),
    ...own.map((tag) => ({
      label: `#${tag}`,
      to: localePath({ path: '/news', query: { tag } }),
    })),
  ]
})
</script>

<template>
  <div v-if="item">
    <!-- Герой — «Новости», главный заголовок страницы (h1) — название новости в «01» -->
    <section class="page-hero">
      <img class="hero__bg" src="/images/restaurant-house.jpg" alt="" />
      <div class="container page-hero__content">
        <p class="page-hero__crumb">
          <NuxtLink :to="localePath('/')">{{ t('nav.home') }}</NuxtLink> /
          <NuxtLink :to="localePath('/news')">{{ t('news.title') }}</NuxtLink>
        </p>
        <p class="page-hero__title">{{ t('news.title') }}</p>
        <p class="page-hero__lead">{{ t('news.heroLead') }}</p>
      </div>
    </section>

    <section id="novost" class="section section--bg1">
      <div class="container">
        <header class="section-head">
          <p class="section-head__crumb">
            <time :datetime="item.publishedAt">{{ date }}</time>
          </p>
          <h1 class="section-head__title">
            <span class="section-head__num">01</span> {{ item.title }}
          </h1>
          <NuxtLink class="section-head__more" :to="localePath('/news')">{{
            t('news.allNews')
          }}</NuxtLink>
        </header>
        <div class="story story--sticky news-story">
          <div class="story__text">
            <h2 v-if="item.lead" class="intro__title">{{ item.lead }}</h2>
            <!-- Текст из редактора админки, очищен на сервере при сохранении (server/utils/rich-text.ts) -->
            <!-- eslint-disable-next-line vue/no-v-html -->
            <div class="article--rich" v-html="item.body" />
          </div>
          <!-- Обложка открывается крупно по клику (то же окно, что у галереи). На телефоне колонка
               распадается: фото с хэштегами — над текстом -->
          <figure class="story__media" data-zoom>
            <div class="news-story__photo">
              <button
                v-if="coverPhoto"
                class="photo__frame gallery__open"
                type="button"
                :aria-label="t('restaurant.gallery.open', { caption: item.title })"
                @click="lightbox?.open(0)"
              >
                <img
                  :src="coverPhoto.image.url"
                  :srcset="coverPhoto.image.srcset"
                  sizes="(max-width: 860px) 100vw, 640px"
                  :alt="item.title"
                />
              </button>
              <PhotoFrame v-else src="/images/restaurant-house.jpg" :alt="item.title" />
              <ul v-if="tags.length" class="tags" :aria-label="t('news.tags')">
                <li v-for="tag in tags" :key="tag.label">
                  <NuxtLink :to="tag.to">{{ tag.label }}</NuxtLink>
                </li>
              </ul>
            </div>
            <!-- Цитата — по желанию; на телефоне встаёт после текста (style.css, .news-story) -->
            <blockquote v-if="item.quote" class="quote news-story__quote">«{{ item.quote }}»</blockquote>
          </figure>
          <GalleryLightbox v-if="coverPhoto" ref="lightbox" :photos="[coverPhoto]" />
        </div>
      </div>
    </section>

    <section v-if="item.more.length" class="section section--bg2 news-more">
      <div class="container">
        <SectionHead
          num="02"
          :crumb="t('news.crumb')"
          :title="t('news.other')"
          :more="{ to: localePath('/news'), label: t('news.allNews') }"
        />
        <ul class="grid-3 news">
          <NewsCard v-for="n in item.more" :key="n.id" :item="n" />
        </ul>
      </div>
    </section>
  </div>
</template>
