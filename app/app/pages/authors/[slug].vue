<script setup lang="ts">
// Страница автора из админки «Авторы» (7.2, слой 2 — 04.12.2026): баннер, «Об авторе» и разделы
// по порядку — работы, выставки, записи, видео, книги, карточки, отзывы, свободный текст. Пустые разделы сервер
// не отдаёт, номера идут подряд. Автор выключен на этом языке или «Музей» скрыт — 404.
// Вид — как author-kirillov.html и author-maljutina.html прототипа.
import type { SiteAuthor, SiteAuthorBlock } from '#shared/authors'
import type { SiteGalleryPhoto } from '#shared/site-restaurant'
import type { VideoTrack } from '~/components/VideoTracks.vue'
import { formatPrice } from '#shared/money'

const route = useRoute()
const { t, locale } = useI18n()
const localePath = useLocalePath()

const slug = computed(() => String(route.params.slug))
const { data: author, error } = await useFetch<SiteAuthor>('/api/site/authors/item', {
  query: { locale, slug },
})
if (error.value || !author.value) {
  throw createError({ statusCode: 404, statusMessage: 'Page not found', fatal: true })
}
// Адрес один на все языки; на языке, где автора нет, переключатель ведёт в «Музей»
setLangFallback(author.value.locales, (l) => localePath('/museum', l))

useSeo(() => ({
  title: author.value?.name,
  seo: author.value?.seo,
  image: author.value?.photo ?? author.value?.legacyPhoto,
}))

const a = computed(() => author.value!)
/** Баннер показывает не имя — тогда имя заголовком первого раздела, иначе «Об авторе» */
const aboutTitle = computed(() => (a.value.heroTitle ? a.value.name : t('author.about')))
const num = (i: number) => String(i + 2).padStart(2, '0')
const photoSrc = computed(() => a.value.photo?.url ?? a.value.legacyPhoto ?? '')

// Окна с фото: картины — обычное, афиши — узкое. Ключ — номер раздела
type Box = { open: (id: number) => void } | null
const boxes = ref<Record<number, Box>>({})
const photos = (b: SiteAuthorBlock): SiteGalleryPhoto[] =>
  b.items.map((i, n) => ({
    id: n + 1,
    categoryId: 0,
    image: i.image ?? { id: '', url: i.legacyImage ?? '', srcset: '', width: 0, height: 0 },
    // У картины в окне — описание, если есть; подпись видна под ней (14.12.2026)
    caption: i.body || i.caption,
  }))

const tracks = (b: SiteAuthorBlock): VideoTrack[] =>
  b.items.map((i) => ({
    title: i.caption,
    meta: i.youtube ? t('author.records.ready') : t('author.records.soon'),
    youtube: i.youtube,
  }))
</script>

<template>
  <div>
    <section class="page-hero">
      <img class="hero__bg" src="/images/weapons-2.jpg" alt="" />
      <div class="container page-hero__content">
        <p class="page-hero__crumb">
          <NuxtLink :to="localePath('/')">{{ t('nav.home') }}</NuxtLink> /
          <NuxtLink :to="localePath('/museum')">{{ t('nav.museum') }}</NuxtLink> /
          <NuxtLink :to="localePath('/museum') + '#avtory'">{{
            t('museum.authors.title')
          }}</NuxtLink>
          / {{ a.name }}
        </p>
        <h1 class="page-hero__title">{{ a.heroTitle || a.name }}</h1>
        <p v-if="a.heroLead || a.role" class="page-hero__lead">{{ a.heroLead || a.role }}</p>
      </div>
    </section>

    <!-- 01 Об авторе: портрет слева в треть ширины, 3:4 -->
    <section id="ob-avtore" class="section section--bg1">
      <div class="container">
        <SectionHead
          num="01"
          :crumb="a.aboutCrumb || undefined"
          :title="aboutTitle"
          :more="{ to: localePath('/museum') + '#avtory', label: t('author.all') }"
        />
        <div class="story story--reverse story--third story--media-first">
          <div class="story__text">
            <h3 v-if="a.aboutLead" class="intro__title">{{ a.aboutLead }}</h3>
            <!-- eslint-disable-next-line vue/no-v-html -- HTML очищен при сохранении (cleanRichText) -->
            <div v-if="a.about" class="author-text" v-html="a.about" />
            <p v-else-if="a.summary">{{ a.summary }}</p>
            <dl v-if="a.facts.length" class="facts">
              <div v-for="f in a.facts" :key="f.label" class="facts__row">
                <dt>{{ f.label }}</dt>
                <dd>{{ f.value }}</dd>
              </div>
            </dl>
          </div>
          <figure class="story__media">
            <PhotoFrame :src="photoSrc" :alt="a.name" />
            <figcaption v-if="a.quote" class="quote story__quote">{{ a.quote }}</figcaption>
          </figure>
        </div>
      </div>
    </section>

    <section
      v-for="(b, i) in a.blocks"
      :key="i"
      class="section"
      :class="[
        b.kind === 'books' ? 'section--shop' : i % 2 ? 'section--bg1' : 'section--bg2',
        `author-block author-block--${b.kind}`,
      ]"
    >
      <div class="container">
        <SectionHead
          :num="num(i)"
          :crumb="b.crumb || undefined"
          :title="b.title"
          :long="b.title.length > 36"
          :mid="b.title.length > 22 && b.title.length <= 36"
          :more="
            b.kind === 'books'
              ? { to: localePath('/shop') + '#books', label: t('home.shop.allBooks') }
              : undefined
          "
        />

        <!-- Вводный текст над картинами, афишами, карточками и отзывами (14.12.2026);
             над книгами — только заголовок (22.12.2026, страница Лаана) -->
        <div
          v-if="
            ['works', 'shows', 'cards', 'reviews', 'books'].includes(b.kind) && (b.lead || b.text)
          "
          class="intro intro--single intro--wide"
        >
          <h3 v-if="b.lead" class="intro__title">{{ b.lead }}</h3>
          <!-- eslint-disable-next-line vue/no-v-html -- HTML очищен при сохранении -->
          <div v-if="b.text" class="author-text" v-html="b.text" />
        </div>

        <!-- Работы и выставки: крупно по нажатию; у работ — подпись под картиной -->
        <template v-if="b.kind === 'works' || b.kind === 'shows'">
          <ul class="gallery" :class="b.kind === 'works' ? 'gallery--works' : 'gallery--posters'">
            <li v-for="p in photos(b)" :key="p.id">
              <button
                class="photo__frame gallery__open"
                type="button"
                :aria-label="t('restaurant.gallery.open', { caption: p.caption })"
                @click="boxes[i]?.open(p.id)"
              >
                <img
                  :src="p.image.url"
                  :srcset="p.image.srcset || undefined"
                  :alt="p.caption"
                  loading="lazy"
                />
              </button>
              <p v-if="b.kind === 'works' && b.items[p.id - 1]?.caption" class="gallery__caption">
                {{ b.items[p.id - 1]!.caption }}
              </p>
            </li>
          </ul>
          <GalleryLightbox
            :ref="(el) => (boxes[i] = el as Box)"
            :photos="photos(b)"
            :poster="b.kind === 'shows'"
          />
        </template>

        <!-- Записи: с обложкой — текст слева, список справа; без — текст над списком -->
        <template v-else-if="b.kind === 'records'">
          <div v-if="b.cover || b.legacyCover" class="story story--aside story--wide-text">
            <div class="story__text">
              <h3 v-if="b.lead" class="intro__title">{{ b.lead }}</h3>
              <!-- eslint-disable-next-line vue/no-v-html -- HTML очищен при сохранении -->
              <div v-if="b.text" class="author-text" v-html="b.text" />
            </div>
            <div class="story__media">
              <p v-if="b.listTitle" class="h4">{{ b.listTitle }}</p>
              <VideoTracks :tracks="tracks(b)">
                <div class="tracks__book">
                  <img
                    :src="b.cover?.url ?? b.legacyCover ?? ''"
                    :alt="b.coverCaption"
                    loading="lazy"
                  />
                  <p>{{ b.coverCaption }}</p>
                </div>
              </VideoTracks>
            </div>
          </div>
          <template v-else>
            <div v-if="b.lead || b.text" class="intro intro--single intro--wide">
              <h3 v-if="b.lead" class="intro__title">{{ b.lead }}</h3>
              <!-- eslint-disable-next-line vue/no-v-html -- HTML очищен при сохранении -->
              <div v-if="b.text" class="author-text" v-html="b.text" />
            </div>
            <p v-if="b.listTitle" class="h4 tracks__head">{{ b.listTitle }}</p>
            <VideoTracks :tracks="tracks(b)" :cols="b.items.length > 4" />
          </template>
        </template>

        <!-- Видео: текст слева, заставка ролика справа -->
        <div v-else-if="b.kind === 'video'" class="story">
          <div class="story__text">
            <h3 v-if="b.lead" class="intro__title">{{ b.lead }}</h3>
            <!-- eslint-disable-next-line vue/no-v-html -- HTML очищен при сохранении -->
            <div v-if="b.text" class="author-text" v-html="b.text" />
          </div>
          <div class="story__media">
            <YoutubeVideo :id="b.youtube!" :title="b.lead || b.title" />
          </div>
        </div>

        <!-- Книги — карточки магазина, только те, что в продаже на этом языке -->
        <ul v-else-if="b.kind === 'books'" class="products">
          <li v-for="p in b.books" :key="p.id" class="product">
            <div class="product__img">
              <img
                v-if="p.photo"
                :src="p.photo.url"
                :srcset="p.photo.srcset"
                sizes="(max-width: 640px) 50vw, 280px"
                :alt="p.name"
                loading="lazy"
              />
            </div>
            <div class="product__body">
              <p v-if="p.lead" class="product__cat">{{ p.lead }}</p>
              <h3 class="product__name">
                <NuxtLink class="product__link" :to="localePath(`/shop/${p.slug}`)">{{
                  p.name
                }}</NuxtLink>
              </h3>
            </div>
            <div class="product__foot">
              <p class="product__price">
                <template v-if="p.priceFrom">{{ t('shop.from') }} </template
                >{{ formatPrice(p.priceCents) }}
              </p>
              <NuxtLink class="btn btn--sm" :to="localePath(`/shop/${p.slug}`)">{{
                t('museum.books.buy')
              }}</NuxtLink>
            </div>
          </li>
        </ul>

        <!-- Карточки: фото, заголовок, текст — как новости, без ссылки -->
        <ul v-else-if="b.kind === 'cards'" class="grid-3 news workshop">
          <li v-for="(c, k) in b.items" :key="k">
            <PhotoFrame
              v-if="c.image || c.legacyImage"
              :src="c.image?.url ?? c.legacyImage ?? ''"
              :alt="c.caption"
            />
            <h3 v-if="c.caption" class="news__title">{{ c.caption }}</h3>
            <p v-if="c.body">{{ c.body }}</p>
          </li>
        </ul>

        <!-- Отзывы: по два в ряд, без звёзд -->
        <ul v-else-if="b.kind === 'reviews'" class="grid-2">
          <li v-for="(r, k) in b.items" :key="k" class="review">
            <p class="review__text">{{ r.body }}</p>
            <p v-if="r.caption" class="review__source">{{ r.caption }}</p>
          </li>
        </ul>

        <!-- Свободный раздел -->
        <div v-else class="intro intro--single intro--wide">
          <h3 v-if="b.lead" class="intro__title">{{ b.lead }}</h3>
          <!-- eslint-disable-next-line vue/no-v-html -- HTML очищен при сохранении -->
          <div v-if="b.text" class="author-text" v-html="b.text" />
        </div>
      </div>
    </section>
  </div>
</template>
