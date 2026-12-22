// Письма покупателю (7.3, решение 28.11.2026). Доступно в серверном коде без импорта.
// На языке версии сайта, где оформлен заказ (тексты et/en — проверить переводчику).
// Ответ на письмо уходит на «почту для заявок» из настроек сайта. Что ушло — в историю заказа.
// Вид — HTML в стиле сайта (mail-layout.ts), с текстовой версией.
//
// accepted — заказ принят, без онлайн-оплаты: пришлём, как оплатить;
// paid — оплачен (SumUp или персонал); ready — готов к выдаче; shipped — отправлен (трек-номер);
// cancelled — отменён персоналом. Отмена по сроку — без письма.
import { eq } from 'drizzle-orm'
import { orderHistory, orders, type OrderRow } from '../db/schema'
import type { ContentLocale } from '#shared/locales'
import { formatPrice } from '#shared/money'
import {
  DOWNLOAD_LINK_DAYS,
  DOWNLOAD_MAX,
  type BuyerLetter,
  type DownloadLink,
} from '#shared/orders'
import { defaultNotifications, notificationsSchema } from '#shared/site-settings'
import type { Letter, LetterBlock } from './mail-layout'

type Item = { name: string; label: string; qty: number; priceCents: number; kind: string }
type Order = OrderRow & { items: Item[] }

const ADDRESS = {
  ru: 'таверне «Петровская Таможня», Mere 10, Палдиски',
  et: 'kõrtsis Peetri Toll, Mere 10, Paldiski',
  en: 'Tavern Peetri Toll, Mere 10, Paldiski',
} as const

/** Слова и фразы писем на трёх языках */
const L = {
  ru: {
    hello: (name: string) => `Здравствуйте, ${name}!`,
    order: (id: number, date: string) => `Заказ № ${id} от ${date}`,
    delivery: 'Доставка',
    free: 'бесплатно',
    total: 'Итого',
    receive: 'Получение',
    pickup: `самовывоз в ${ADDRESS.ru}`,
    parcel: (carrier: string, point: string) => `почтомат ${carrier}: ${point}`,
    eu: (where: string) => `почтой: ${where}`,
    trackingLabel: 'Трек-номер',
    footer: 'Вопросы по заказу — просто ответьте на это письмо.',
    download: 'Скачать',
    accepted: {
      subject: (id: number) => `Заказ № ${id} принят — Tavern Peetri Toll`,
      text: 'Спасибо за заказ в музейной лавке Peetri Toll! Мы проверим наличие и пришлём на этот адрес, как его оплатить.',
    },
    paid: {
      subject: (id: number) => `Заказ № ${id} оплачен — Tavern Peetri Toll`,
      text: 'Спасибо за покупку в музейной лавке Peetri Toll! Мы получили оплату.',
      pickup: `Заказ можно будет забрать в ${ADDRESS.ru} в часы работы ресторана — напишем, когда он будет готов.`,
      parcel: 'Отправим в почтомат в течение 1–2 рабочих дней и пришлём трек-номер.',
      eu: 'Отправим посылку в течение 1–2 рабочих дней и пришлём трек-номер.',
      digital: 'Ссылки на цифровые покупки пришлём отдельным письмом.',
      waiver:
        'Вы согласились получить цифровые товары сразу: после начала скачивания право отказаться от них пропадает (условия продажи, раздел «Право отказаться от покупки»).',
    },
    links: {
      subject: (id: number) => `Ссылки на скачивание — заказ № ${id}, Tavern Peetri Toll`,
      text: 'Высылаем новые ссылки на цифровые покупки из вашего заказа. Прежние ссылки больше не работают.',
      head: `Цифровые покупки — по ссылкам ниже. Каждая действует ${DOWNLOAD_LINK_DAYS} дней, скачать можно до ${DOWNLOAD_MAX} раз:`,
    },
    ready: {
      subject: (id: number) => `Заказ № ${id} готов к выдаче — Tavern Peetri Toll`,
      text: `Ваш заказ собран и ждёт вас в ${ADDRESS.ru}. Забрать его можно в часы работы ресторана — назовите номер заказа.`,
    },
    shipped: {
      subject: (id: number) => `Заказ № ${id} отправлен — Tavern Peetri Toll`,
      parcel: 'Заказ отправлен в почтомат. Код для получения придёт в SMS от службы доставки.',
      eu: 'Посылка отправлена. Срок доставки — от 5 до 14 дней, зависит от страны.',
      other: 'Заказ отправлен.',
    },
    cancelled: {
      subject: (id: number) => `Заказ № ${id} отменён — Tavern Peetri Toll`,
      text: 'Ваш заказ отменён. Если он был оплачен, мы свяжемся с вами насчёт возврата денег. Если отмена для вас неожиданна — ответьте на это письмо.',
    },
  },
  et: {
    hello: (name: string) => `Tere, ${name}!`,
    order: (id: number, date: string) => `Tellimus nr ${id}, ${date}`,
    delivery: 'Kohaletoimetamine',
    free: 'tasuta',
    total: 'Kokku',
    receive: 'Kättesaamine',
    pickup: 'järeletulek: Peetri Tolli kõrts, Mere 10, Paldiski',
    parcel: (carrier: string, point: string) => `pakiautomaat ${carrier}: ${point}`,
    eu: (where: string) => `postiga: ${where}`,
    trackingLabel: 'Jälgimiskood',
    footer: 'Küsimused tellimuse kohta — vastake lihtsalt sellele kirjale.',
    download: 'Laadi alla',
    accepted: {
      subject: (id: number) => `Tellimus nr ${id} on vastu võetud — Tavern Peetri Toll`,
      text: 'Täname tellimuse eest Peetri Tolli muuseumipoes! Kontrollime saadavust ja saadame sellele aadressile, kuidas tellimuse eest tasuda.',
    },
    paid: {
      subject: (id: number) => `Tellimus nr ${id} on makstud — Tavern Peetri Toll`,
      text: 'Täname ostu eest Peetri Tolli muuseumipoes! Makse on kätte saadud.',
      pickup: `Tellimuse saab kätte ${ADDRESS.et} restorani lahtiolekuaegadel — anname teada, kui see on valmis.`,
      parcel: 'Saadame pakiautomaati 1–2 tööpäeva jooksul ja saadame jälgimiskoodi.',
      eu: 'Saadame paki teele 1–2 tööpäeva jooksul ja saadame jälgimiskoodi.',
      digital: 'Digitaalsete ostude lingid saadame eraldi kirjaga.',
      waiver:
        'Nõustusite saama digitaalsed kaubad kohe: allalaadimise alustamisel kaob taganemisõigus (müügitingimused, osa „Taganemisõigus“).',
    },
    links: {
      subject: (id: number) => `Allalaadimislingid — tellimus nr ${id}, Tavern Peetri Toll`,
      text: 'Saadame teie tellimuse digitaalsetele ostudele uued lingid. Varasemad lingid enam ei tööta.',
      head: `Digitaalsed ostud — allolevate linkide kaudu. Iga link kehtib ${DOWNLOAD_LINK_DAYS} päeva, alla laadida saab kuni ${DOWNLOAD_MAX} korda:`,
    },
    ready: {
      subject: (id: number) => `Tellimus nr ${id} on valmis — Tavern Peetri Toll`,
      text: `Teie tellimus on komplekteeritud ja ootab teid ${ADDRESS.et}. Selle saab kätte restorani lahtiolekuaegadel — öelge tellimuse number.`,
    },
    shipped: {
      subject: (id: number) => `Tellimus nr ${id} on teele saadetud — Tavern Peetri Toll`,
      parcel: 'Tellimus on saadetud pakiautomaati. Kättesaamise kood tuleb SMS-iga kullerfirmalt.',
      eu: 'Pakk on teele saadetud. Kohaletoimetamine võtab 5–14 päeva, sõltuvalt riigist.',
      other: 'Tellimus on teele saadetud.',
    },
    cancelled: {
      subject: (id: number) => `Tellimus nr ${id} on tühistatud — Tavern Peetri Toll`,
      text: 'Teie tellimus on tühistatud. Kui see oli juba makstud, võtame raha tagastamise osas teiega ühendust. Kui tühistamine tuli üllatusena, vastake sellele kirjale.',
    },
  },
  en: {
    hello: (name: string) => `Hello ${name},`,
    order: (id: number, date: string) => `Order No. ${id}, ${date}`,
    delivery: 'Shipping',
    free: 'free',
    total: 'Total',
    receive: 'Delivery method',
    pickup: `pickup at ${ADDRESS.en}`,
    parcel: (carrier: string, point: string) => `parcel locker ${carrier}: ${point}`,
    eu: (where: string) => `by post: ${where}`,
    trackingLabel: 'Tracking number',
    footer: 'Questions about your order? Just reply to this email.',
    download: 'Download',
    accepted: {
      subject: (id: number) => `Order No. ${id} received — Tavern Peetri Toll`,
      text: 'Thank you for your order at the Peetri Toll museum shop! We will check availability and send you payment details to this address.',
    },
    paid: {
      subject: (id: number) => `Order No. ${id} paid — Tavern Peetri Toll`,
      text: 'Thank you for shopping at the Peetri Toll museum shop! We have received your payment.',
      pickup: `You can collect your order at ${ADDRESS.en} during restaurant opening hours — we will let you know when it is ready.`,
      parcel:
        'We will send it to the parcel locker within 1–2 working days and email you the tracking number.',
      eu: 'We will send the parcel within 1–2 working days and email you the tracking number.',
      digital: 'Links to your digital purchases will follow in a separate email.',
      waiver:
        'You agreed to receive the digital products immediately: once you start downloading, the right of withdrawal ends (terms of sale, “Right of withdrawal”).',
    },
    links: {
      subject: (id: number) => `Download links — order No. ${id}, Tavern Peetri Toll`,
      text: 'Here are new links to the digital purchases from your order. The previous links no longer work.',
      head: `Your digital purchases are at the links below. Each link is valid for ${DOWNLOAD_LINK_DAYS} days and allows up to ${DOWNLOAD_MAX} downloads:`,
    },
    ready: {
      subject: (id: number) => `Order No. ${id} is ready for pickup — Tavern Peetri Toll`,
      text: `Your order is packed and waiting for you at ${ADDRESS.en}. Collect it during restaurant opening hours — just give your order number.`,
    },
    shipped: {
      subject: (id: number) => `Order No. ${id} has been sent — Tavern Peetri Toll`,
      parcel:
        'Your order is on its way to the parcel locker. The pickup code will come by SMS from the carrier.',
      eu: 'Your parcel is on its way. Delivery takes 5 to 14 days depending on the country.',
      other: 'Your order has been sent.',
    },
    cancelled: {
      subject: (id: number) => `Order No. ${id} cancelled — Tavern Peetri Toll`,
      text: 'Your order has been cancelled. If it was already paid, we will contact you about the refund. If this comes as a surprise, please reply to this email.',
    },
  },
} satisfies Record<ContentLocale, unknown>

const dateFmt = { et: 'et-EE', en: 'en-GB', ru: 'ru-RU' } as const

function countryName(code: string, locale: ContentLocale) {
  try {
    return new Intl.DisplayNames(dateFmt[locale], { type: 'region' }).of(code) ?? code
  } catch {
    return code
  }
}

/** Куда и как получить — одной строкой на языке письма */
function receiveLine(o: Order, t: (typeof L)[ContentLocale]): string | null {
  const s = o.shipTo
  if (s?.method === 'parcel') return t.parcel(s.carrier, s.point)
  if (s?.method === 'eu')
    return t.eu(`${countryName(s.country, o.locale)}, ${s.postcode}, ${s.address}`)
  if (o.delivery === 'pickup') return t.pickup
  return null
}

/** Состав и суммы: «Заказ № 2001 от 28.11.2026», строки, доставка, итого */
function summary(o: Order, t: (typeof L)[ContentLocale]): LetterBlock {
  const date = o.createdAt.toLocaleDateString(dateFmt[o.locale], { timeZone: 'Europe/Tallinn' })
  return {
    kind: 'order',
    head: t.order(o.id, date),
    items: o.items.map((i) => ({
      what: i.label ? `${i.name} (${i.label})` : i.name,
      qty: i.qty,
      price: formatPrice(i.priceCents),
      sum: formatPrice(i.qty * i.priceCents),
    })),
    rows:
      o.delivery !== 'none'
        ? [[t.delivery, o.deliveryCents ? formatPrice(o.deliveryCents) : t.free]]
        : [],
    total: [t.total, formatPrice(o.totalCents)],
  }
}

/** «Получение: …» — если есть что получать */
function receiveFacts(o: Order, t: (typeof L)[ContentLocale]): LetterBlock[] {
  const receive = receiveLine(o, t)
  return receive ? [{ kind: 'facts', rows: [[t.receive, receive]] }] : []
}

/** «Ссылки ниже…» и у каждой покупки кнопка «Скачать» */
function linkBlock(links: DownloadLink[], t: (typeof L)[ContentLocale]): LetterBlock {
  return {
    kind: 'links',
    head: t.links.head,
    button: t.download,
    items: links.map((l) => ({ name: l.label ? `${l.name} (${l.label})` : l.name, url: l.url })),
  }
}

const text = (s: string): LetterBlock => ({ kind: 'text', text: s })

/** Письмо по блокам: заголовок — тема без «— Tavern Peetri Toll». Отдельно от отправки — для тестов */
export function buildBuyerLetter(o: Order, kind: BuyerLetter, links: DownloadLink[] = []): Letter {
  const t = L[o.locale] ?? L.ru
  const hasDigital = o.items.some((i) => i.kind === 'digital')
  let subject: string
  let blocks: LetterBlock[]
  switch (kind) {
    case 'accepted':
      subject = t.accepted.subject(o.id)
      blocks = [text(t.accepted.text), summary(o, t), ...receiveFacts(o, t)]
      break
    case 'paid': {
      subject = t.paid.subject(o.id)
      const next = [
        o.delivery === 'pickup' || o.delivery === 'parcel' || o.delivery === 'eu'
          ? t.paid[o.delivery]
          : '',
        hasDigital && !links.length ? t.paid.digital : '',
        hasDigital && o.digitalWaiverAt ? t.paid.waiver : '',
      ].filter(Boolean)
      blocks = [text(t.paid.text), summary(o, t), ...receiveFacts(o, t), ...next.map(text)]
      if (links.length) blocks.push(linkBlock(links, t))
      break
    }
    case 'links':
      subject = t.links.subject(o.id)
      blocks = [text(t.links.text), linkBlock(links, t)]
      break
    case 'ready':
      subject = t.ready.subject(o.id)
      blocks = [text(t.ready.text)]
      break
    case 'shipped': {
      subject = t.shipped.subject(o.id)
      const receive = receiveLine(o, t)
      const facts: [string, string][] = []
      if (receive && o.delivery !== 'pickup') facts.push([t.receive, receive])
      if (o.trackingNo) facts.push([t.trackingLabel, o.trackingNo])
      blocks = [
        text(
          o.delivery === 'parcel'
            ? t.shipped.parcel
            : o.delivery === 'eu'
              ? t.shipped.eu
              : t.shipped.other,
        ),
      ]
      if (facts.length) blocks.push({ kind: 'facts', rows: facts })
      break
    }
    case 'cancelled':
      subject = t.cancelled.subject(o.id)
      blocks = [text(t.cancelled.text)]
      break
  }
  return {
    locale: o.locale,
    subject,
    title: subject.split(' — ')[0]!,
    greeting: t.hello(o.name),
    blocks,
    reply: t.footer,
  }
}

const letterNames: Record<BuyerLetter, string> = {
  accepted: 'заказ принят',
  paid: 'оплачен',
  ready: 'готов к выдаче',
  shipped: 'отправлен',
  cancelled: 'отменён',
  links: 'ссылки на скачивание',
}

/**
 * Отправить письмо покупателю. Ошибки не бросает — пишет в историю заказа, что ушло или почему нет.
 * links — ссылки на скачивание (в «оплачен» и «ссылки»), to — другой адрес (повторная отправка ссылок).
 * Возвращает, ушло ли письмо.
 */
export async function sendBuyerLetter(
  orderId: number,
  kind: BuyerLetter,
  opts: { links?: DownloadLink[]; to?: string } = {},
): Promise<boolean> {
  const o = await useDb().query.orders.findFirst({
    where: eq(orders.id, orderId),
    with: { items: { orderBy: (i, { asc }) => [asc(i.sort)] } },
  })
  if (!o) return false
  const to = opts.to ?? o.email
  const log = (note: string) =>
    useDb().insert(orderHistory).values({ orderId, kind: 'notified', note })
  const what = `Письмо покупателю «${letterNames[kind]}»`
  if (!mailConfigured()) {
    await log(`${what} не отправлено: почта на сервере не настроена`)
    return false
  }
  const { email: replyTo } = await readSetting(
    'notifications',
    notificationsSchema,
    defaultNotifications,
  )
  try {
    await sendLetter(to, buildBuyerLetter(o, kind, opts.links), {
      replyTo: replyTo || undefined,
    })
    const n = opts.links?.length
    await log(`${what} на ${to}${n ? ` (ссылок: ${n})` : ''}`)
    return true
  } catch (e) {
    console.error(`Заказ № ${orderId}: письмо покупателю не ушло`, e)
    await log(`${what} на ${to} не ушло: ${(e as Error).message}`)
    return false
  }
}
