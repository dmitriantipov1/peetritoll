// «Музей» и страница автора — перенос из прототипа как есть (museum.html, author.html, 15.11.2026).
// Пока постоянные данные, не из базы: авторов и книги заказчица будет вести в админке, когда
// дойдём до этого (книги — товары магазина, авторы — своя сущность). Тексты — в переводах.

/** Авторы — карточки в «Музее» и страница-шаблон /authors/<slug> */
export const museumAuthors = [
  { slug: 'kirillov', photo: '/images/author-kirillov.jpg' },
  { slug: 'laan', photo: '/images/author-laan.jpg' },
  { slug: 'maljutina', photo: '/images/author-maljutina.jpg' },
  // Четвёртый автор — 23.11.2026, фото пришлёт заказчица
  { slug: 'kats', photo: '/images/author-kats.jpg' },
] as const
export type MuseumAuthorSlug = (typeof museumAuthors)[number]['slug']

/**
 * Работы художника (04.12.2026): у кого они есть, страница автора — «Работы» с картинами вместо
 * «Книг» и «Текстов» шаблона и «Выставки» — афиши (authorPosters). Подпись — в переводах author.works.<ключ>.
 * Картины целиком, без обрезки (.gallery--works), по нажатию — крупно
 */
export const authorWorks: Partial<
  Record<MuseumAuthorSlug, { key: string; src: string; width: number; height: number }[]>
> = {
  kirillov: [
    { key: 'peter', src: '/images/kirillov-work-1.jpg', width: 1400, height: 931 },
    { key: 'tallinn', src: '/images/kirillov-work-2.jpg', width: 1400, height: 926 },
    { key: 'sign', src: '/images/kirillov-work-3.jpg', width: 1400, height: 986 },
    { key: 'gate', src: '/images/kirillov-work-4.jpg', width: 1400, height: 962 },
  ],
}

/** Афиши выставок художника (04.12.2026): раздел «Выставки» на его странице. Подпись — author.posters.<ключ> */
export const authorPosters: Partial<
  Record<MuseumAuthorSlug, { key: string; src: string; width: number; height: number }[]>
> = {
  kirillov: [
    { key: 'graafika', src: '/images/kirillov-poster-1.jpg', width: 919, height: 1300 },
    { key: 'lisaku', src: '/images/kirillov-poster-2.jpg', width: 919, height: 1300 },
    { key: 'portraits', src: '/images/kirillov-poster-3.jpg', width: 919, height: 1300 },
    { key: 'tallinn', src: '/images/kirillov-poster-4.jpg', width: 919, height: 1300 },
  ],
}

/** Книги издательства — как в прототипе: обложки и «Купить» из SumUp-магазина заказчицы */
export const museumBooks = [
  {
    key: 'bajki',
    price: '10,00 €',
    cover: 'https://images.sumup.com/img_4JCFJXNJ6H8B4ADHSJG1KQHB3D/image.png',
    url: 'https://peetritoll.sumupstore.com/toode/bajki-iz-za-barnoj-stojki',
  },
  {
    key: 'byloj',
    price: '12,00 €',
    cover: 'https://images.sumup.com/img_0G8BBCKVBM95NVYTSNS180BZCS/image.png',
    url: 'https://peetritoll.sumupstore.com/toode/byloj-paldiski-i-ego-ludi',
  },
  {
    key: 'rodnoj',
    price: '15,00 €',
    cover: 'https://images.sumup.com/img_229JGJ4Q7E80YRH6Y3C8VABYNE/image.png',
    url: 'https://peetritoll.sumupstore.com/toode/moj-rodnoj-paldiski',
  },
  {
    key: 'lood',
    price: '10,00 €',
    cover: 'https://images.sumup.com/img_6N5M8Y9MW39WGRC52XJ7V3XP7V/image.png',
    url: 'https://peetritoll.sumupstore.com/toode/lood-baarileti-tagant',
  },
  {
    key: 'kodulinn',
    price: '15,00 €',
    cover: 'https://images.sumup.com/img_4N8FJBPZDW80ATF832FR3HD759/image.png',
    url: 'https://peetritoll.sumupstore.com/toode/kodulinn-paldiski',
  },
] as const

/**
 * Страница Галины Малютиной (01.12.2026): записи на YouTube. id — из ссылки youtu.be/<id>;
 * null — записи ещё нет (кнопка неактивна). Названия — в переводах author.maljutina.*
 */
export const maljutinaExcerpts = [
  { key: 'happiness', youtube: 'sim5hUBUmlc' },
  { key: 'vera', youtube: '7jEjUtaAddQ' },
] as const
export const maljutinaHistoryVideo = 'Qe0nLjbjo9k'
/** Десять стихов в записи; названия и ссылки присылает заказчица — пока одно (02.12.2026) */
export const maljutinaPoems: { key: string; youtube: string | null }[] = [
  { key: 'firstFeat', youtube: 'DuGYR9oekkc' },
  ...Array.from({ length: 9 }, (_, i) => ({ key: `poem${i + 2}`, youtube: null })),
]
/** Её книги в «Книгах» — из книг издательства */
export const maljutinaBookKeys = ['bajki', 'lood'] as const
