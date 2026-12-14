// Оформление писем гостю в стиле сайта (решение 28.11.2026). Доступно в серверном коде без импорта.
//
// Письмо описывается блоками (абзац, состав заказа, строки «что — значение», ссылки, кнопка),
// renderLetter собирает из них и HTML, и текстовую версию — одно и то же содержание, текст
// для программ без HTML. HTML — таблицами со встроенными стилями: так его одинаково показывают
// Gmail, Outlook и почта на телефоне. Шрифты сайта есть не везде — дальше в списке похожие.
// Логотип — вложением (cid:logo), а не ссылкой на сайт: виден без «показать картинки».
//
// Письма персоналу остаются текстом (sendMail без html).
import type { ContentLocale } from '#shared/locales'

/** Цвета и шрифты — из токенов style.css */
const C = {
  gold: '#CBAA58',
  goldText: '#8A5B0B',
  red: '#993122',
  brown: '#3C1F0C',
  light: '#D9CEBB',
  grey: '#6F6C6C',
  ink: '#1F1A16',
  bg1: '#EDE5D8',
  bg2: '#F4EFE6',
  bg4: '#E4DAC9',
  card: '#FAF7F2',
}
const F = {
  deco: "Kurale, Georgia, 'Times New Roman', serif",
  head: "Lora, Georgia, 'Times New Roman', serif",
  body: "'Source Sans 3', 'Segoe UI', Arial, Helvetica, sans-serif",
}

export type LetterBlock =
  /** Абзац */
  | { kind: 'text'; text: string }
  /** Мелкий серый абзац — оговорки, «если вы не подписывались» */
  | { kind: 'note'; text: string }
  /** Состав заказа: строки товаров, доставка, итого */
  | {
      kind: 'order'
      head: string
      items: { what: string; qty: number | string; price: string; sum: string }[]
      rows: [string, string][]
      total: [string, string]
    }
  /** «Получение: …», «Трек-номер: …» */
  | { kind: 'facts'; rows: [string, string][] }
  /** Ссылки на скачивание: у каждой покупки кнопка */
  | { kind: 'links'; head: string; items: { name: string; url: string }[]; button: string }
  /** Одна большая кнопка; в тексте — сама ссылка */
  | { kind: 'button'; label: string; url: string }
  /** Низ письма рассылки: почему пришло и ссылка «Отписаться» (этап 5) */
  | { kind: 'unsubscribe'; text: string; label: string; url: string }

export interface Letter {
  locale: ContentLocale
  subject: string
  /** Крупный заголовок в письме */
  title: string
  /** «Здравствуйте, Анна!» — над заголовком */
  greeting: string
  blocks: LetterBlock[]
  /** «Вопросы по заказу — просто ответьте на это письмо» — в подвале */
  reply?: string
}

const SIGN: Record<ContentLocale, string> = {
  ru: 'Tavern Peetri Toll, Mere 10, Палдиски',
  et: 'Tavern Peetri Toll, Mere 10, Paldiski',
  en: 'Tavern Peetri Toll, Mere 10, Paldiski',
}

const esc = (s: string) =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

/** Текстовая версия — как письма были до HTML */
function blockText(b: LetterBlock): string[] {
  switch (b.kind) {
    case 'text':
    case 'note':
      return [b.text]
    case 'order':
      return [
        b.head,
        ...b.items.map((i) => `  ${i.what} — ${i.qty} × ${i.price} = ${i.sum}`),
        ...[...b.rows, b.total].map(([k, v]) => `${k}: ${v}`),
      ]
    case 'facts':
      return b.rows.map(([k, v]) => `${k}: ${v}`)
    case 'links':
      return [b.head, ...b.items.map((i) => `  ${i.name}: ${i.url}`)]
    case 'button':
      return [b.url]
    case 'unsubscribe':
      return [b.text, `${b.label}: ${b.url}`]
  }
}

function letterText(l: Letter): string {
  const parts = [l.greeting, '', ...l.blocks.flatMap((b) => [...blockText(b), ''])]
  if (l.reply) parts.push(l.reply, '')
  parts.push(SIGN[l.locale], siteUrl())
  return parts.join('\n')
}

const p = (html: string, style = '') =>
  `<p style="margin:0 0 16px;font-family:${F.body};font-size:16px;line-height:1.6;color:${C.ink};${style}">${html}</p>`

/** Кнопка как .btn--red на сайте, только залитая — в письме её должно быть видно сразу */
function button(label: string, url: string, small = false) {
  const pad = small ? '9px 16px' : '14px 28px'
  const size = small ? '14px' : '16px'
  return (
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>` +
    `<td style="background:${C.red};border-radius:2px">` +
    `<a href="${esc(url)}" target="_blank" style="display:inline-block;padding:${pad};font-family:${F.deco};` +
    `font-size:${size};letter-spacing:.12em;text-transform:uppercase;color:${C.bg2};text-decoration:none;white-space:nowrap">` +
    `${esc(label)}</a></td></tr></table>`
  )
}

const cell = (html: string, style = '') =>
  `<td style="padding:10px 0;font-family:${F.body};font-size:15px;line-height:1.45;color:${C.ink};vertical-align:top;${style}">${html}</td>`

function blockHtml(b: LetterBlock): string {
  switch (b.kind) {
    case 'text':
      return p(esc(b.text))
    case 'note':
      return p(esc(b.text), `font-size:14px;color:${C.grey}`)
    case 'order': {
      const line = `border-top:1px solid ${C.bg4}`
      const items = b.items
        .map(
          (i) =>
            `<tr>${cell(
              `${esc(i.what)}<br><span style="font-size:13px;color:${C.grey}">${i.qty} × ${esc(i.price)}</span>`,
              line,
            )}${cell(esc(i.sum), `${line};text-align:right;white-space:nowrap;padding-left:16px`)}</tr>`,
        )
        .join('')
      const rows = b.rows
        .map(
          ([k, v]) =>
            `<tr>${cell(esc(k), `${line};color:${C.grey}`)}${cell(esc(v), `${line};text-align:right;white-space:nowrap;padding-left:16px`)}</tr>`,
        )
        .join('')
      const totalStyle = `border-top:2px solid ${C.gold};font-family:${F.head};font-size:18px;font-weight:700;color:${C.brown};padding-top:12px`
      const total = `<tr>${cell(esc(b.total[0]), totalStyle)}${cell(esc(b.total[1]), `${totalStyle};text-align:right;white-space:nowrap`)}</tr>`
      return (
        `<p style="margin:8px 0 6px;font-family:${F.head};font-size:13px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:${C.goldText}">${esc(b.head)}</p>` +
        `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px">${items}${rows}${total}</table>`
      )
    }
    case 'facts':
      return b.rows
        .map(([k, v]) =>
          p(`<span style="color:${C.grey}">${esc(k)}:</span> ${esc(v)}`, 'margin-bottom:8px'),
        )
        .join('')
    case 'links': {
      const items = b.items
        .map(
          (i) =>
            `<tr><td style="padding:6px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" ` +
            `style="background:${C.card};border:1px solid ${C.bg4}"><tr>` +
            `<td style="padding:14px 16px;font-family:${F.head};font-size:16px;line-height:1.4;color:${C.brown};vertical-align:middle">${esc(i.name)}</td>` +
            `<td align="right" style="padding:10px 12px 10px 0;vertical-align:middle;width:1%">${button(b.button, i.url, true)}</td>` +
            `</tr></table></td></tr>`,
        )
        .join('')
      return (
        p(esc(b.head), 'margin-bottom:8px') +
        `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px">${items}</table>`
      )
    }
    case 'button':
      return `<div style="margin:8px 0 24px">${button(b.label, b.url)}</div>`
    case 'unsubscribe':
      return p(
        `${esc(b.text)} <a href="${esc(b.url)}" target="_blank" style="color:${C.grey}">${esc(b.label)}</a>`,
        `font-size:13px;color:${C.grey};margin:24px 0 0;padding-top:16px;border-top:1px solid ${C.bg4}`,
      )
  }
}

function letterHtml(l: Letter): string {
  const site = siteUrl()
  const siteHost = site.replace(/^https?:\/\//, '')
  // Текст для строки предпросмотра в списке писем — первый абзац
  const first = l.blocks.find((b) => b.kind === 'text')
  const preheader = first?.kind === 'text' ? first.text : ''
  return `<!doctype html>
<html lang="${l.locale}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${esc(l.subject)}</title>
<link href="https://fonts.googleapis.com/css2?family=Kurale&family=Lora:wght@400;700&family=Source+Sans+3:wght@400;600&display=swap" rel="stylesheet">
<style>
  @media (max-width: 620px) {
    .pt-sheet { padding: 28px 20px 24px !important; }
    .pt-title { font-size: 24px !important; }
    .pt-foot { padding: 22px 20px !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background:${C.bg1}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${C.bg1}">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.bg1}">
<tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px">
<tr><td align="center" style="background:#000;border-top:8px solid ${C.red};padding:26px 24px 22px">
<a href="${esc(site)}/${l.locale}" target="_blank"><img src="cid:logo" width="360" alt="Tavern Peetri Toll" style="display:block;width:100%;max-width:360px;height:auto;border:0;color:${C.gold};font-family:${F.head};font-size:22px"></a>
</td></tr>
<tr><td class="pt-sheet" style="background:${C.bg2};padding:36px 40px 28px">
${p(esc(l.greeting), `color:${C.grey};margin-bottom:6px`)}
<h1 class="pt-title" style="margin:0;font-family:${F.head};font-size:28px;line-height:1.25;font-weight:700;color:${C.brown}">${esc(l.title)}</h1>
<div style="width:64px;height:2px;background:${C.gold};margin:16px 0 24px;font-size:0;line-height:0">&nbsp;</div>
${l.blocks.map(blockHtml).join('\n')}
</td></tr>
<tr><td class="pt-foot" align="center" style="background:#000;padding:24px 40px;font-family:${F.deco};font-size:15px;line-height:1.7;color:${C.light}">
${l.reply ? `${esc(l.reply)}<br>` : ''}${esc(SIGN[l.locale])}<br>
<a href="${esc(site)}/${l.locale}" target="_blank" style="color:${C.gold};text-decoration:none">${esc(siteHost)}</a>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`
}

/** Тема, текст и HTML письма — для sendMail и тестов */
export function renderLetter(l: Letter): { subject: string; text: string; html: string } {
  return { subject: l.subject, text: letterText(l), html: letterHtml(l) }
}

let logo: Buffer | undefined

/** Логотип подвала сайта, уменьшенный (server/assets/mail/logo.png) — вложением в письмо */
export async function letterLogo(): Promise<MailAttachment> {
  logo ??= Buffer.from(
    (await useStorage('assets:server').getItemRaw<ArrayBuffer>('mail/logo.png')) as ArrayBuffer,
  )
  return { filename: 'logo.png', content: logo, contentType: 'image/png', cid: 'logo' }
}

/** Отправить письмо гостю: HTML с логотипом и текстовая версия */
export async function sendLetter(
  to: string,
  l: Letter,
  opts: { replyTo?: string; headers?: Record<string, string> } = {},
) {
  await sendMail({
    to,
    ...renderLetter(l),
    replyTo: opts.replyTo,
    headers: opts.headers,
    attachments: [await letterLogo()],
  })
}
