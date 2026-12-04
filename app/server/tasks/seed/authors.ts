// Авторы «Музея» — перенос из кода в базу (7.2, решение 04.12.2026): четыре автора, как они сейчас
// на сайте (app/utils/museum.ts, тексты — в ru.json): только настоящие тексты и фото, без заглушек
// шаблона. Тексты — русские, показ — на всех трёх языках, как было. Заводит автора, только если
// его адрес свободен: правки из админки не затирает. Дальше авторы ведутся в админке.
//
// Запуск при работающем приложении:
//   docker compose exec app npx nuxi task run seed:authors
import { and, asc, eq, inArray } from 'drizzle-orm'
import { authors, productPhotos, productTranslations } from '../../db/schema'
import type { AuthorInput } from '#shared/authors'

type Texts = NonNullable<AuthorInput['texts']['ru']>
type Block = AuthorInput['blocks'][number]

const texts = (t: Partial<Texts> & { name: string }): Texts => ({
  role: '',
  summary: '',
  heroTitle: '',
  heroLead: '',
  aboutCrumb: '',
  aboutLead: '',
  about: '',
  quote: '',
  facts: [],
  seoTitle: '',
  seoDescription: '',
  ...t,
})

const block = (b: Partial<Block> & Pick<Block, 'kind'>): Block => ({
  texts: {},
  coverId: null,
  legacyCover: null,
  coverCaption: {},
  youtube: null,
  items: [],
  ...b,
})

const image = (src: string, caption: string) => ({
  imageId: null,
  legacyImage: src,
  youtube: null,
  productId: null,
  caption: { ru: caption },
})

const record = (caption: string, youtube: string | null) => ({
  imageId: null,
  legacyImage: null,
  youtube,
  productId: null,
  caption: { ru: caption },
})

const p = (...lines: string[]) => lines.map((l) => `<p>${l}</p>`).join('')

/** Товар магазина по адресу на русском — для блока «Книги» и обложки над записями */
async function findProduct(slug: string) {
  const [row] = await useDb()
    .select({ id: productTranslations.productId })
    .from(productTranslations)
    .where(and(eq(productTranslations.slug, slug), eq(productTranslations.locale, 'ru')))
    .limit(1)
  if (!row) return null
  const [photo] = await useDb()
    .select({ mediaId: productPhotos.mediaId })
    .from(productPhotos)
    .where(eq(productPhotos.productId, row.id))
    .orderBy(asc(productPhotos.sort))
    .limit(1)
  return { id: row.id, photoId: photo?.mediaId ?? null }
}

async function seedData(): Promise<AuthorInput[]> {
  const bajki = await findProduct('bayki-iz-za-barnoy-stoyki')
  const lood = await findProduct('lood-baarileti-tagant')
  const all = ['et', 'en', 'ru'] as AuthorInput['locales']
  const museumCrumb = 'Хранители и летописцы Палдиски'

  return [
    {
      slug: 'kirillov',
      locales: all,
      photoId: null,
      legacyPhoto: '/images/author-kirillov.jpg',
      texts: {
        ru: texts({
          name: 'Андрей Кириллов',
          role: 'Художник, график',
          summary:
            'Картины об истории Палдиски и о Салавате Юлаеве, иллюстрированная туристическая карта Пакри, иллюстрации к сборникам местных авторов.',
          aboutCrumb: museumCrumb,
          facts: [
            { label: 'Кто', value: 'Художник, график' },
            { label: 'Работы', value: 'Живопись маслом, рисунки карандашом' },
            { label: 'Выставки', value: 'Палдиски, Таллин, Лисаку' },
          ],
        }),
      },
      blocks: [
        block({
          kind: 'works',
          texts: { ru: { crumb: 'Живопись и графика', title: 'Работы' } },
          items: [
            image('/images/kirillov-work-1.jpg', 'Пётр I на берегу Пакри. Масло, 2017'),
            image('/images/kirillov-work-2.jpg', 'Старый Таллин. Масло'),
            image('/images/kirillov-work-3.jpg', 'Указатель «Tavern». Карандаш, 2008'),
            image('/images/kirillov-work-4.jpg', 'Вход в таверну. Карандаш, 2010'),
          ],
        }),
        block({
          kind: 'shows',
          texts: { ru: { crumb: 'Афиши', title: 'Выставки' } },
          items: [
            image(
              '/images/kirillov-poster-1.jpg',
              '«Графика» — выставка графического рисунка. Музей-ателье Амандуса Адамсона, Палдиски, 4–22 августа',
            ),
            image(
              '/images/kirillov-poster-2.jpg',
              'Выставка картин маслом. Библиотека Лисаку, июль–август',
            ),
            image(
              '/images/kirillov-poster-3.jpg',
              '«Исторические портреты в творчестве Андрея Кириллова». Музей-ателье Амандуса Адамсона, Палдиски, 1–31 августа 2024',
            ),
            image(
              '/images/kirillov-poster-4.jpg',
              'Персональная выставка живописи. Таллинская центральная библиотека, 1–15 декабря',
            ),
          ],
        }),
      ],
    },
    {
      slug: 'laan',
      locales: all,
      photoId: null,
      legacyPhoto: '/images/author-laan.jpg',
      texts: {
        ru: texts({
          name: 'Пауль Лаан',
          role: 'Филолог, архивист',
          summary:
            'Сын последнего начальника довоенной таможни. Его мемуары о детстве в стенах этого здания сохранили для нас историю дома.',
          aboutCrumb: museumCrumb,
        }),
      },
      blocks: [],
    },
    {
      slug: 'maljutina',
      locales: all,
      photoId: null,
      legacyPhoto: '/images/author-maljutina.jpg',
      texts: {
        ru: texts({
          name: 'Галина Малютина',
          role: 'Писательница',
          summary:
            'Стихи, проза, песни и «Байки из-за барной стойки». Аудиокнигу можно послушать после покупки.',
          heroTitle: 'Писательница и поэтесса',
          heroLead: 'От правдивых баек до проникновенных стихов',
          aboutCrumb: 'Об авторе',
          aboutLead: 'Свидетельница перемен',
          about: p(
            'Галина Малютина — поэтесса и современный писатель Эстонии из города Палдиски, автор суперпопулярного сборника юмористических рассказов «Байки из-за барной стойки», стихотворения «История славного города Палдиски» и многих других стихов и рассказов.',
            'Творчество Галины представлено на страницах книги Павла Макарова «Отражение. Время перемен», в сборнике авторов портала proza.ru «Перекрёсток судеб» и литературного альманаха любителей русской словесности «Радуга над мысом Пакри».',
            'Её тексты полюбились многим за лёгкий слог, добрый юмор и ту редкую задушевную манеру повествования, при которой кажется, что все истории рассказывают лично тебе где-то в уютном кафе за чашечкой кофе.',
          ),
          quote: 'Мой способ шутить — это рассказывать правду.',
        }),
      },
      blocks: [
        block({
          kind: 'records',
          texts: {
            ru: {
              title: 'От правдивых баек до проникновенных стихов',
              lead: 'Сборник юмористических рассказов, основанных на реальных событиях',
              text:
                p(
                  'Все эти истории произошли в Палдиски — в стенах нынешней таверны «Петровская Таможня», которая с 1989 по 2010 год носила название сауна-бар «Садко» и была любимым местом встречи не только для местных жителей, но и для моряков со всего света.',
                  'Галина с юмором описывает всё, что происходило у неё на глазах, превращая суету и парадоксы эпохи в живые новеллы о времени горбачёвской перестройки, ГКЧП, развала СССР, медной лихорадки и первых годах свободной Эстонии.',
                  'Книга уже вышла на трёх языках — русском, эстонском и финском, а на русском доступна и аудиоверсия в неподражаемом исполнении Виктории Гутник.',
                ) +
                '<blockquote><p>Мы планируем издать книгу и на других языках, поэтому открыты к сотрудничеству с не лишёнными чувства юмора переводчиками. В первую очередь хотелось бы перевести книгу на английский, шведский и латышский — <a href="/ru/contacts#napisat">напишите нам</a>, если хотите поучаствовать в проекте.</p></blockquote>',
              listTitle: 'Послушать отрывок',
            },
          },
          coverId: bajki?.photoId ?? null,
          coverCaption: { ru: 'Аудиокнига «Байки из-за барной стойки», читает Виктория Гутник' },
          items: [
            record('Женское счастье', 'sim5hUBUmlc'),
            record('Маленькая Вера', '7jEjUtaAddQ'),
          ],
        }),
        block({
          kind: 'video',
          texts: {
            ru: {
              crumb: 'Стихотворная летопись',
              title: 'История города',
              lead: 'Три века истории в стихотворной форме',
              text: p(
                '«История славного города Палдиски» — это уже полюбившаяся многим стихотворная летопись в исполнении автора, дополненная продуманным видеорядом, где старинные карты и фотографии сменяются морскими пейзажами и знакомыми видами города.',
                'Этот небольшой видеоролик за несколько минут познакомит вас с основными вехами истории города и позволит понять его особый характер.',
              ),
            },
          },
          youtube: 'Qe0nLjbjo9k',
        }),
        block({
          kind: 'records',
          texts: {
            ru: {
              crumb: 'Стихи',
              title: 'Поэзия',
              lead: 'Слова и музыка, рождающие настроение',
              text: p(
                'В этом разделе можно послушать другие стихотворения автора. Особую глубину и атмосферу каждой записи придаёт музыкальное сопровождение Полины Черкасовой, выполненное специально для этого проекта.',
              ),
              listTitle: 'Послушать стихотворения',
            },
          },
          items: [record('Первый подвиг', 'DuGYR9oekkc')],
        }),
        block({
          kind: 'text',
          texts: {
            ru: {
              crumb: 'Особые формы',
              title: 'Песни и стихи на заказ',
              text:
                p(
                  'Кроме прозы и поэзии, в творчестве Галины есть особые направления: строки, написанные с расчётом, чтобы когда-нибудь стать песней, и личные стихотворения к важным датам, в которых оживают семейные истории.',
                ) +
                '<h3>Авторские песни</h3>' +
                p(
                  'Пока что большинство песенных строк ждут своего музыкального воплощения, но песню «Одинокая женщина» на музыку Аллы Зохиной можно послушать уже сейчас.',
                ) +
                '<h3>Стихи на заказ</h3>' +
                p(
                  'Галина пишет стихи на заказ к юбилеям и дням рождения, превращая поздравление в настоящую семейную историю. Всё начинается с тёплого интервью, где она подробно расспрашивает о юбиляре, собирая живые детали из биографии, а лишь потом вплетает их в стихотворное повествование.',
                  'В итоге получается не просто поздравительная открытка в стихах, а живая история семьи, которую хочется перечитывать снова и снова.',
                ),
            },
          },
        }),
        block({
          kind: 'books',
          texts: { ru: { crumb: 'Книгопечатня', title: 'Книги' } },
          items: [bajki, lood]
            .filter((b) => b !== null)
            .map((b) => ({
              imageId: null,
              legacyImage: null,
              youtube: null,
              productId: b.id,
              caption: {},
            })),
        }),
      ],
    },
    {
      slug: 'kats',
      locales: all,
      photoId: null,
      legacyPhoto: '/images/author-kats.jpg',
      texts: {
        ru: texts({
          name: 'Йосеф Кац',
          role: 'Писатель',
          summary:
            'Автор книги «Былой Палдиски и его люди»: летопись города через истории его жителей и тех, чья жизнь в разные эпохи так или иначе оказалась с ним связана.',
          aboutCrumb: museumCrumb,
        }),
      },
      blocks: [],
    },
  ]
}

export default defineTask({
  meta: {
    name: 'seed:authors',
    description: 'Перенести авторов «Музея» из кода в базу (если адреса свободны)',
  },
  async run() {
    const data = await seedData()
    const existing = await useDb()
      .select({ slug: authors.slug })
      .from(authors)
      .where(
        inArray(
          authors.slug,
          data.map((a) => a.slug),
        ),
      )
    const taken = new Set(existing.map((r) => r.slug))
    const created: string[] = []
    for (const author of data) {
      if (taken.has(author.slug)) continue
      // HTML рассказа и разделов чистит saveAuthor — тем же белым списком, что у редактора
      await saveAuthor(null, author, null)
      created.push(author.slug)
    }
    return { result: { created, skipped: [...taken] } }
  },
})
