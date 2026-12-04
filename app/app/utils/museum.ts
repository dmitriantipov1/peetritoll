// «Музей» — книги издательства, перенос из прототипа как есть (museum.html, 15.11.2026): обложки
// и «Купить» в SumUp-магазине заказчицы. Тексты — в переводах. Авторы — в админке «Авторы» (7.2,
// с 04.12.2026), их здесь больше нет.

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
