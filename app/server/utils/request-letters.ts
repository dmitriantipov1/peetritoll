// Письма гостю по заявкам (7.1, решение 28.11.2026). Доступно в серверном коде без импорта.
// Только если гость оставил e-mail. На языке версии сайта, с которой пришла заявка (тексты
// et/en — проверить переводчику). Ответ — на «почту для заявок». Что ушло — в историю заявки.
// Вид — HTML в стиле сайта (mail-layout.ts), с текстовой версией.
//
// accepted — заявка с сайта принята; confirmed — персонал перевёл в «Согласована»;
// cancelled — в «Отменена»; changed — поменяли дату, время или число гостей.
import { eq } from 'drizzle-orm'
import { materialEvents, requestHistory, requests, type RequestRow } from '../db/schema'
import type { ContentLocale } from '#shared/locales'
import { formatPrice } from '#shared/money'
import { catalogUnitShort } from '#shared/catalog'
import type { Localized } from '#shared/menu'
import {
  requestGuestFields,
  requestLetterNames,
  type RequestChange,
  type RequestLetter,
  type RequestType,
  type TourTopic,
} from '#shared/requests'
import { defaultNotifications, notificationsSchema } from '#shared/site-settings'
import { contactsSettingsSchema, defaultContacts } from '#shared/contacts'
import type { Letter, LetterBlock } from './mail-layout'

type Words = {
  hello: (name: string) => string
  reply: (phone: string) => string
  what: string
  event: string
  date: string
  time: string
  guests: string
  comment: string
  calc: string
  estimate: string
  notOffer: string
  changedHead: string
  nowHead: string
  types: Record<RequestType, string>
  topics: Record<TourTopic, string>
  lunchModes: Record<'onsite' | 'pickup', string>
  /** Заголовки: «Заявка № 1066 принята» */
  title: Record<RequestLetter, (id: number, type: RequestType) => string>
  /** Первый абзац «принята» — что дальше, как на экране после отправки формы */
  accepted: Record<RequestType, string>
  confirmed: Record<RequestType, string>
  cancelled: string
  changed: string
}

/** «Запрос» у банкета и группы, «предзаказ» у обеда, «запись» у мероприятия — как на сайте */
const ruNoun = (t: RequestType) =>
  t === 'banquet' || t === 'group'
    ? ['Запрос', 'принят', 'подтверждён', 'отменён']
    : t === 'lunch'
      ? ['Предзаказ', 'принят', 'подтверждён', 'отменён']
      : t === 'event'
        ? ['Запись', 'принята', 'подтверждена', 'отменена']
        : ['Заявка', 'принята', 'подтверждена', 'отменена']

const W: Record<ContentLocale, Words> = {
  ru: {
    hello: (name) => `Здравствуйте, ${name}!`,
    reply: (phone) =>
      `Вопросы и изменения — просто ответьте на это письмо или позвоните нам: ${phone}.`,
    what: 'Заявка',
    event: 'Мероприятие',
    date: 'Дата',
    time: 'Время',
    guests: 'Гостей',
    comment: 'Ваш комментарий',
    calc: 'Расчёт',
    estimate: 'Ориентировочно',
    notOffer:
      'Предварительный расчёт, не является офертой: окончательную смету пришлём после разговора.',
    changedHead: 'Что изменилось:',
    nowHead: 'Сейчас в заявке:',
    types: {
      table: 'Бронь стола',
      banquet: 'Банкет',
      group: 'Обед для группы',
      lunch: 'Предзаказ обеда',
      tour: 'Экскурсия',
      event: 'Запись на мероприятие',
    },
    topics: {
      program: 'Экскурсионная программа',
      exhibition: 'Экскурсия по выставке',
      secrets: '«Тайны старой таможни»',
      guide: 'Тур с местным гидом',
      radioguides: 'Радиогиды в аренду',
      pakri: 'Pakri Express',
      other: 'Экскурсия',
    },
    lunchModes: { onsite: 'на месте', pickup: 'с собой' },
    title: {
      accepted: (id, t) => `${ruNoun(t)[0]} № ${id} ${ruNoun(t)[1]}`,
      confirmed: (id, t) => `${ruNoun(t)[0]} № ${id} ${ruNoun(t)[2]}`,
      cancelled: (id, t) => `${ruNoun(t)[0]} № ${id} ${ruNoun(t)[3]}`,
      changed: (id) => `Изменения по заявке № ${id}`,
    },
    accepted: {
      table:
        'Спасибо! Мы позвоним, чтобы подтвердить бронь. Пока не подтвердили, стол не закреплён.',
      banquet:
        'Спасибо за запрос! Мы свяжемся с вами для подтверждения — по телефону или письмом, вместе со сметой. Пока мы не подтвердили дату, зал не забронирован.',
      group:
        'Спасибо за запрос! Мы свяжемся с вами, уточним время прибытия и меню. Пока мы не подтвердили заказ, обед не готовится.',
      lunch:
        'Спасибо! Обед будет готов к вашему приходу. Мы позвоним, если что-то изменится. Оплата на месте.',
      tour: 'Спасибо! Мы свяжемся с вами, чтобы обсудить детали и подтвердить.',
      event: 'Спасибо, вы записаны — ждём вас!',
    },
    confirmed: {
      table: 'Ваш стол забронирован — ждём вас!',
      banquet: 'Мы подтвердили банкет: дата и зал за вами.',
      group: 'Мы подтвердили заказ — обед будет готов к прибытию группы.',
      lunch: 'Мы подтвердили предзаказ — обед будет готов к вашему приходу.',
      tour: 'Мы подтвердили экскурсию — ждём вас!',
      event: 'Мы подтвердили вашу запись — ждём вас!',
    },
    cancelled:
      'Ваша заявка отменена. Если это для вас неожиданно или хотите выбрать другое время — ответьте на это письмо или позвоните нам.',
    changed: 'Мы внесли изменения в вашу заявку.',
  },
  et: {
    hello: (name) => `Tere, ${name}!`,
    reply: (phone) =>
      `Küsimuste ja muudatuste korral vastake lihtsalt sellele kirjale või helistage: ${phone}.`,
    what: 'Taotlus',
    event: 'Üritus',
    date: 'Kuupäev',
    time: 'Kellaaeg',
    guests: 'Külalisi',
    comment: 'Teie kommentaar',
    calc: 'Arvestus',
    estimate: 'Orienteeruvalt',
    notOffer: 'Esialgne arvestus, ei ole pakkumus: lõpliku eelarve saadame pärast vestlust.',
    changedHead: 'Mis muutus:',
    nowHead: 'Taotluses praegu:',
    types: {
      table: 'Laua broneering',
      banquet: 'Bankett',
      group: 'Grupilõuna',
      lunch: 'Lõuna eeltellimus',
      tour: 'Ekskursioon',
      event: 'Üritusele registreerimine',
    },
    topics: {
      program: 'Ekskursiooniprogramm',
      exhibition: 'Näituse ekskursioon',
      secrets: '„Vana tolli saladused“',
      guide: 'Tuur kohaliku giidiga',
      radioguides: 'Raadiogiidide rent',
      pakri: 'Pakri Express',
      other: 'Ekskursioon',
    },
    lunchModes: { onsite: 'kohapeal', pickup: 'kaasa' },
    title: {
      accepted: (id) => `Taotlus nr ${id} on vastu võetud`,
      confirmed: (id) => `Taotlus nr ${id} on kinnitatud`,
      cancelled: (id) => `Taotlus nr ${id} on tühistatud`,
      changed: (id) => `Muudatused taotluses nr ${id}`,
    },
    accepted: {
      table:
        'Aitäh! Helistame broneeringu kinnitamiseks. Kuni me pole kinnitanud, laud ei ole broneeritud.',
      banquet:
        'Aitäh päringu eest! Võtame kinnitamiseks ühendust — telefoni või kirja teel koos eelarvega. Kuni kuupäev pole kinnitatud, saal ei ole broneeritud.',
      group:
        'Aitäh päringu eest! Võtame ühendust, et täpsustada saabumisaeg ja menüü. Kuni tellimus pole kinnitatud, lõunat ei valmistata.',
      lunch:
        'Aitäh! Lõuna on teie saabumiseks valmis. Helistame, kui midagi muutub. Tasumine kohapeal.',
      tour: 'Aitäh! Võtame ühendust, et arutada üksikasju ja kinnitada.',
      event: 'Aitäh, olete registreeritud — ootame teid!',
    },
    confirmed: {
      table: 'Teie laud on broneeritud — ootame teid!',
      banquet: 'Kinnitasime banketi: kuupäev ja saal on teie päralt.',
      group: 'Kinnitasime tellimuse — lõuna on grupi saabumiseks valmis.',
      lunch: 'Kinnitasime eeltellimuse — lõuna on teie saabumiseks valmis.',
      tour: 'Kinnitasime ekskursiooni — ootame teid!',
      event: 'Kinnitasime teie registreerimise — ootame teid!',
    },
    cancelled:
      'Teie taotlus on tühistatud. Kui see tuli üllatusena või soovite valida teise aja, vastake sellele kirjale või helistage meile.',
    changed: 'Tegime teie taotluses muudatusi.',
  },
  en: {
    hello: (name) => `Hello ${name},`,
    reply: (phone) => `Questions or changes? Just reply to this email or call us: ${phone}.`,
    what: 'Request',
    event: 'Event',
    date: 'Date',
    time: 'Time',
    guests: 'Guests',
    comment: 'Your comment',
    calc: 'Estimate',
    estimate: 'Approximately',
    notOffer: 'A preliminary estimate, not an offer: we will send the final quote after we talk.',
    changedHead: 'What changed:',
    nowHead: 'Your request now:',
    types: {
      table: 'Table booking',
      banquet: 'Banquet',
      group: 'Group lunch',
      lunch: 'Lunch pre-order',
      tour: 'Tour',
      event: 'Event registration',
    },
    topics: {
      program: 'Tour programme',
      exhibition: 'Exhibition tour',
      secrets: '“Secrets of the Old Customs House”',
      guide: 'Tour with a local guide',
      radioguides: 'Radio guide rental',
      pakri: 'Pakri Express',
      other: 'Tour',
    },
    lunchModes: { onsite: 'eat in', pickup: 'takeaway' },
    title: {
      accepted: (id) => `Request No. ${id} received`,
      confirmed: (id) => `Request No. ${id} confirmed`,
      cancelled: (id) => `Request No. ${id} cancelled`,
      changed: (id) => `Changes to request No. ${id}`,
    },
    accepted: {
      table:
        'Thank you! We will call you to confirm the booking. Until we confirm, the table is not reserved.',
      banquet:
        'Thank you for your request! We will contact you to confirm — by phone or email, together with a quote. Until we confirm the date, the hall is not reserved.',
      group:
        'Thank you for your request! We will contact you to agree on the arrival time and menu. Until we confirm the order, the lunch is not prepared.',
      lunch:
        'Thank you! Your lunch will be ready when you arrive. We will call if anything changes. Payment on site.',
      tour: 'Thank you! We will contact you to discuss the details and confirm.',
      event: 'Thank you, you are registered — we look forward to seeing you!',
    },
    confirmed: {
      table: 'Your table is booked — we look forward to seeing you!',
      banquet: 'We have confirmed your banquet: the date and the hall are yours.',
      group: 'We have confirmed the order — lunch will be ready when the group arrives.',
      lunch: 'We have confirmed your pre-order — lunch will be ready when you arrive.',
      tour: 'We have confirmed your tour — we look forward to seeing you!',
      event: 'We have confirmed your registration — we look forward to seeing you!',
    },
    cancelled:
      'Your request has been cancelled. If this comes as a surprise or you would like another time, reply to this email or call us.',
    changed: 'We have made changes to your request.',
  },
}

const intl = { et: 'et-EE', en: 'en-GB', ru: 'ru-RU' } as const

/** «чт, 12 ноября 2026 г.» на языке письма */
function dateText(date: string, locale: ContentLocale): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString(intl[locale], {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

const pick = (v: Localized<string> | null | undefined, locale: ContentLocale) =>
  (v?.[locale] || v?.ru || v?.et || v?.en || '').trim()

/** Значение поля визита для письма */
function fieldText(field: string, v: string | number | null, locale: ContentLocale): string {
  if (v === null || v === '') return '—'
  return field === 'visitDate' ? dateText(String(v), locale) : String(v)
}

/** Когда мероприятие — из материала (в заявке даты нет) */
export async function eventWhen(r: RequestRow) {
  if (r.details.type !== 'event') return null
  const [e] = await useDb()
    .select({ date: materialEvents.date, time: materialEvents.startTime })
    .from(materialEvents)
    .where(eq(materialEvents.materialId, r.details.materialId))
    .limit(1)
  return e ?? null
}

/** Что заказано, когда, сколько — строками «что — значение» */
function factRows(
  r: RequestRow,
  w: Words,
  when: { date: string; time: string | null } | null,
): [string, string][] {
  const l = r.locale
  const d = r.details
  const rows: [string, string][] = []
  if (d.type === 'event') rows.push([w.event, pick(d.title, l)])
  else if (d.type === 'tour') {
    rows.push([
      w.what,
      d.program ? pick(d.program.titles, l) || w.topics.program : w.topics[d.topic],
    ])
  } else if (d.type === 'lunch') rows.push([w.what, `${w.types.lunch}, ${w.lunchModes[d.mode]}`])
  else rows.push([w.what, w.types[d.type]])

  const date = r.visitDate ?? when?.date ?? null
  const time = r.visitTime ?? when?.time ?? null
  if (date) rows.push([w.date, dateText(date, l)])
  if (time) rows.push([w.time, time])
  if (r.guests) rows.push([w.guests, String(r.guests)])
  return rows
}

/** Расчёт банкета, группы, обеда — снимок из заявки */
function calcBlocks(r: RequestRow, w: Words): LetterBlock[] {
  if (!r.calc?.lines.length) return []
  const l = r.locale
  return [
    {
      kind: 'order',
      head: w.calc,
      items: r.calc.lines.map((x) => ({
        what:
          x.ref.kind === 'groupMenu'
            ? `${pick(x.category, l)} «${pick(x.names, l)}»`
            : pick(x.names, l),
        qty: x.unit && x.unit !== 'portion' ? `${x.qty} ${catalogUnitShort[x.unit][l]}` : x.qty,
        price: formatPrice(x.priceCents),
        sum: formatPrice(x.priceCents * x.qty),
      })),
      rows: [],
      total: [w.estimate, formatPrice(r.calc.totalCents)],
    },
    { kind: 'note', text: w.notOffer },
  ]
}

/** Письмо по блокам. Отдельно от отправки — для проверки и тестов */
export function buildRequestLetter(
  r: RequestRow,
  kind: RequestLetter,
  opts: {
    changes?: RequestChange[]
    when?: { date: string; time: string | null } | null
    /** Телефон ресторана из «Контактов» */
    phone?: string
  } = {},
): Letter {
  const w = W[r.locale] ?? W.ru
  const facts: LetterBlock = { kind: 'facts', rows: factRows(r, w, opts.when ?? null) }
  const changes = (opts.changes ?? []).filter((c) =>
    (requestGuestFields as readonly string[]).includes(c.field),
  )
  const changeBlocks: LetterBlock[] = changes.length
    ? [
        { kind: 'text', text: w.changedHead },
        {
          kind: 'facts',
          rows: changes.map((c) => [
            c.field === 'visitDate' ? w.date : c.field === 'visitTime' ? w.time : w.guests,
            `${fieldText(c.field, c.from, r.locale)} → ${fieldText(c.field, c.to, r.locale)}`,
          ]),
        },
        { kind: 'text', text: w.nowHead },
      ]
    : []

  let blocks: LetterBlock[]
  switch (kind) {
    case 'accepted':
      blocks = [{ kind: 'text', text: w.accepted[r.type] }, facts]
      if (r.comment) blocks.push({ kind: 'facts', rows: [[w.comment, r.comment]] })
      blocks.push(...calcBlocks(r, w))
      break
    case 'confirmed':
      blocks = [{ kind: 'text', text: w.confirmed[r.type] }, ...changeBlocks, facts]
      break
    case 'cancelled':
      blocks = [{ kind: 'text', text: w.cancelled }, facts]
      break
    case 'changed':
      blocks = [{ kind: 'text', text: w.changed }, ...changeBlocks, facts]
      break
  }
  const title = w.title[kind](r.id, r.type)
  return {
    locale: r.locale,
    subject: `${title} — Tavern Peetri Toll`,
    title,
    greeting: w.hello(r.name),
    blocks,
    reply: w.reply(opts.phone || defaultContacts.phone),
  }
}

/**
 * Отправить письмо гостю. Нет почты у гостя — ничего не делаем (решение 28.11.2026).
 * Ошибки не бросает: что ушло или почему нет — в историю заявки.
 */
export async function sendRequestLetter(
  id: number,
  kind: RequestLetter,
  opts: { changes?: RequestChange[]; userId?: number | null } = {},
): Promise<boolean> {
  const [r] = await useDb().select().from(requests).where(eq(requests.id, id)).limit(1)
  if (!r?.email) return false
  const log = (note: string) =>
    useDb()
      .insert(requestHistory)
      .values({ requestId: id, kind: 'notified', note, userId: opts.userId ?? null })
  const what = `Письмо гостю «${requestLetterNames[kind]}»`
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
    const letter = buildRequestLetter(r, kind, {
      changes: opts.changes,
      when: await eventWhen(r),
      phone: (await readSetting('contacts', contactsSettingsSchema, defaultContacts)).phone,
    })
    await sendLetter(r.email, letter, { replyTo: replyTo || undefined })
    await log(`${what} на ${r.email}`)
    return true
  } catch (e) {
    console.error(`Заявка № ${id}: письмо гостю не ушло`, e)
    await log(`${what} на ${r.email} не ушло: ${(e as Error).message}`)
    return false
  }
}
