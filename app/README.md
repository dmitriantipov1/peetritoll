# Peetri Toll — приложение

Сайт и админка на Nuxt + PostgreSQL. План работ — раздел 6.1 в `../REQUIREMENTS.md`,
что уже сделано — 6.2 «Ход разработки» там же.
Прототип дизайна лежит в корне репозитория и служит эталоном; эта папка на GitHub Pages
не публикуется (`../_config.yml`).

## Что нужно на машине

- Docker (Docker Desktop или OrbStack).
- Для запуска без Docker и для редактора — Node.js 24 (версия в `.nvmrc`).

## Запуск в Docker (основной способ)

```bash
cp .env.example .env
docker compose up
```

- сайт: http://localhost:3000
- проверка, что приложение и база живы: http://localhost:3000/api/health
- миграции применяются сами при старте контейнера `app`
- после смены зависимостей: `docker compose up --build -V`
- после создания новой папки (например, `server/middleware`) сервер в контейнере её
  не замечает: `docker compose restart app`

## Что уже есть

| Адрес                                                | Что там                                                                                                                                                                         |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`                                                  | перенаправляет на язык: `/et`, `/en` или `/ru`                                                                                                                                  |
| `/et`, `/en`, `/ru`                                  | главная: герой, «Ресторан», «Выставка», «Экскурсии и поездки», магазин и мероприятия из базы (`/api/site/home`)                                                                 |
| `/et/banquet`, `/en/banquet`, `/ru/banquet`          | «Пиршества и застолья»: оружейный зал и калькулятор банкета с сетами (`/api/site/banquet`)                                                                                      |
| `/et/services`, `/en/services`, `/ru/services`       | «Экскурсии и поездки»: экскурсии, гиды, аудиогид, радиогиды, Pakri Express (если включён), банкетный зал, заявка «Экскурсия» (`/api/site/services`, `/api/site/requests`)       |
| `/et/about`, `/en/about`, `/ru/about`                | «О нас»: семья, история здания и Палдиски, новости из базы, спонсоры и партнёры                                                                                                 |
| `/et/museum`, `/en/museum`, `/ru/museum`             | «Музей»: выставка, экспонаты, визит, мероприятия из базы, архивы, книги (SumUp), авторы                                                                                         |
| `/ru/authors/<slug>`                                 | страница автора из админки «Авторы»: «Об авторе» и разделы-блоки (`pages/authors/[slug].vue`, `/api/site/authors/item`)                                                         |
| `/et/shop`, `/en/shop`, `/ru/shop`                   | магазин «Музейная лавка»: фильтр по категориям, карточки из базы, «В корзину»; `#books` — сразу категория                                                                       |
| `/ru/shop/<slug>`                                    | страница товара: фото, варианты, цена, характеристики, «Ещё в лавке»                                                                                                            |
| `/ru/cart`                                           | корзина (в браузере, localStorage)                                                                                                                                              |
| `/ru/checkout`                                       | оформление заказа без оплаты: контакты, получение, согласие; заказ «ждёт оплаты» (`POST /api/site/orders`)                                                                      |
| `/ru/order-done?id=<uuid>`                           | «Заказ принят»: номер, сумма, что дальше                                                                                                                                        |
| `/et/restaurant`, `/en/restaurant`, `/ru/restaurant` | «Ресторан»: залы, меню, галерея из базы с фото крупно, отзывы, бронь стола (`/api/site/restaurant`, `/api/site/requests`)                                                       |
| `/et/menu`, `/en/menu`, `/ru/menu`                   | основное меню из базы: разделы, карточки и списки, фильтр по отметкам, фото крупно (`/api/site/menu`)                                                                           |
| `/et/lunch`, `/en/lunch`, `/ru/lunch`                | «Дневная трапеза»: меню дня на неделю (`/api/site/lunch`); ссылок с сайта нет                                                                                                   |
| `/et/group`, `/en/group`, `/ru/group`                | «Устроителям путешествий»: обеды для групп из базы (`/api/site/group`)                                                                                                          |
| `/et/contacts`, `/en/contacts`, `/ru/contacts`       | «Контакты»: адрес, часы, особые дни, как добраться (`/api/site/contacts`, тот же запрос — у подвала); форма «Написать нам» — письмо и Telegram (`/api/site/message`), не заявка |
| `/et/events`, `/en/events`, `/ru/events`             | «Мероприятия»: предстоящие и архив (`/api/site/events`); мероприятие — `/ru/events/<адрес>` (`/api/site/events/item`) с записью (`/api/site/requests`, лимит мест, «Мест нет»)  |
| `/et/news`, `/en/news`, `/ru/news`                   | «Новости»: список с фильтром по темам (`/api/site/news`), подписка на рассылку; новость — `/ru/news/<адрес>` (`/api/site/news/item`)                                            |
| `/et/subscribe?token=…`, `/en/…`, `/ru/…`            | подтверждение подписки по ссылке из письма (`/api/site/subscribe`, `/api/site/subscribe/confirm`)                                                                               |
| `/et/privacy`, `/ru/cookies`…                        | страницы-материалы из админки по их адресу (`/api/site/page`); политика, cookies и условия продажи (`/terms`) — задача `seed:pages`                                             |
| `/admin/login`                                       | вход для сотрудников                                                                                                                                                            |
| `/admin`                                             | заглушка раздела «Заявки»                                                                                                                                                       |
| `/admin/menu`                                        | основное меню: список блюд, поиск, фильтр, «На сайте», порядок перетаскиванием                                                                                                  |
| `/admin/menu/:id`, `/admin/menu/new`                 | карточка блюда, фото — загрузкой файла                                                                                                                                          |
| `/admin/menu/setup`                                  | категории и два справочника отметок, их порядок перетаскиванием                                                                                                                 |
| `/admin/menu/lunch`                                  | дневное меню: неделя по дням, цены, настройки меню дня                                                                                                                          |
| `/admin/menu/banquet`                                | банкетное меню: каталог для калькулятора (цена за единицу: порция, кг, шт.… и «хватает на N гостей»), сеты, настройки                                                           |
| `/admin/menu/group`                                  | групповое меню — «Трапезы групп»: обеды с ценой с человека, настройки запроса группы                                                                                            |
| `/admin/tours`                                       | экскурсионные программы для «Экскурсий и поездок»: тексты и имя гида на трёх языках, цена за группу или с человека, языки, фото; порядок перетаскиванием, право `tours`         |
| `/admin/authors`, `/admin/authors/:id`, `new`        | авторы «Музея» (7.2): порядок перетаскиванием, «Об авторе» на трёх языках, портрет, языки показа, разделы-блоки                                                                 |
| `/admin/contacts`                                    | контакты и часы: часы работы, особые дни, адрес, связь, соцсети, предпросмотр подвала                                                                                           |
| `/admin/settings`                                    | настройки сайта: разделы и языки, почта для заявок, мероприятия и афиши                                                                                                         |
| `/admin/materials`                                   | новости, мероприятия, страницы: список, карточка с редактором текста                                                                                                            |
| `/admin/gallery`                                     | галерея: фото по категориям, подписи, порядок перетаскиванием, категории                                                                                                        |
| `/admin/staff`, `/admin/staff/:id`, `new`            | сотрудники: список с доступом и статусом, карточка — роль, права по разделам, отключить                                                                                         |
| `/admin/password?token=…`                            | задать пароль по ссылке из «Сотрудников» — без входа                                                                                                                            |
| `/admin`                                             | заявки: сводка, вкладки по видам, статус, дата визита, поиск                                                                                                                    |
| `/admin/requests/:id`                                | карточка заявки: визит, расчёт, гость, история, статус                                                                                                                          |
| `/admin/newsletters`, `/admin/newsletters/:id`       | рассылка: письма подписчикам на трёх языках, просмотр, пробное письмо себе (этап 5)                                                                                             |
| `/admin/leads`, `/admin/leads/:id`                   | лиды: контакты из заявок, теги, события, рассылка, возможные дубли                                                                                                              |
| `/admin/products`                                    | товары: категории, языки показа кликом, категории магазина, цены доставки                                                                                                       |
| `/admin/products/:id`, `/admin/products/new`         | карточка товара: переводы, фото, варианты, файлы цифровых вариантов по языкам                                                                                                   |
| `/admin/orders`, `/admin/orders/:id`                 | заказы магазина: сводка, статусы, поиск; карточка — состав, получение, трек-номер, история, отмена с возвратом остатка                                                          |
| `/admin/summary`                                     | сводка (8.10): заявки по месяцам, виды и статусы, гости по дате визита, дни недели, откуда пришли, магазин; год и сравнение с прошлым                                           |
| `/api/health`                                        | приложение и база живы                                                                                                                                                          |

Остальные пункты меню админки и ссылки в шапке сайта ведут на ещё не созданные страницы.

## Запуск на машине, база в Docker

```bash
docker compose up db
npm install
npm run db:migrate
npm run dev
```

## Языки

- `@nuxtjs/i18n`, настройки в `nuxt.config.ts` (раздел 5.1 требований)
- у всех публичных страниц префикс: `/et/menu`, `/en/menu`, `/ru/menu`; `/` перенаправляет
  на язык браузера или `/et`, выбор гостя запоминается в cookie `i18n_lang`
- строки интерфейса — `i18n/locales/{et,en,ru}.json`; если перевода нет, показываем эстонский
- ссылки на страницы сайта — через `localePath('/menu')`: префикс добавляется только
  к существующей странице, на несуществующую ссылка останется без него
- страницы админки — без префикса: в каждой `defineI18nRoute(false)`

## Вход в админку

- роли: админ (всё, включая владельцев), владелец (всё, включая сотрудников), сотрудник
  (только выданные разделы) — `shared/access.ts`, решение в 5.2 требований
- регистрации нет; админа и владельца создаёт команда (приложение запущено),
  `role` — `owner` или `admin`:

  ```bash
  docker compose exec app npx nuxi task run users:create \
    --payload '{"email":"olga@peetritoll.ee","name":"Ольга Петрова","role":"owner","password":"не короче 10 символов"}'
  ```

- если единственный владелец или админ потерял пароль — новый командой; старые сессии закрываются:

  ```bash
  docker compose exec app npx nuxi task run users:reset-password \
    --payload '{"email":"olga@peetritoll.ee","password":"новый пароль"}'
  ```

- сотрудников заводит владелец в разделе «Сотрудники» (`/admin/staff`, API `/api/admin/staff`).
  Кто кого может менять — `shared/staff.ts` (`canManage`, `assignableRoles`), проверяет сервер
  (`server/utils/staff.ts`): админ — всех; владелец — только сотрудников (админов и владельцев
  видит без правки, роль «владелец» не выдаёт); себе роль не меняют и себя не отключают.
  Права хранятся без «нет доступа» и без раздела «Сотрудники» (`cleanPermissions`).
  Новый сотрудник создаётся без пароля — статус «Приглашён». Отключение и новые права действуют сразу
- ссылки «задать пароль» — `server/utils/password-links.ts`, таблица `password_links`: в базе только
  SHA-256 от ключа ссылки, сама ссылка показывается один раз в ответе
  `POST /api/admin/staff/:id/password-link`. Ни разу не входил — приглашение на 7 дней, иначе —
  новый пароль на 24 часа: прежний пароль и сессии гаснут сразу. Новая ссылка гасит прежнюю.
  Адрес ссылки — от `NUXT_PUBLIC_I18N_BASE_URL`. Страница `/admin/password?token=…` — без входа
  (`GET /api/auth/password-link`, `POST /api/auth/password`), после пароля человек сразу входит
- в разработке задача запускается и запросом к dev-серверу, если `nuxi task run` в контейнере
  зависает: `curl -X POST localhost:3000/_nitro/tasks/users:reset-password -d '{"payload":{…}}'`
- сессия — зашифрованная cookie `pt_admin` (nuxt-auth-utils), 12 часов,
  с «Запомнить меня» — 30 дней; ключ — `NUXT_APP_SECRET` (`.env.example`)
- страницы админки: `definePageMeta({ layout: 'admin', access: [...разделы] })`,
  без входа ведут на `/admin/login`, без прав — 403 (`app/middleware/admin.global.ts`)
- запросы `/api/admin/**` — только для вошедших; права на раздел обработчик проверяет сам:
  `await requireAccess(event, 'menu', 'edit')` (`server/utils/auth.ts`)
- 5 неудачных попыток входа за 15 минут — вход с этого адреса на эту почту закрыт на 15 минут

## Настройки сайта

- таблица `settings` «ключ → значение» (JSON), чтение и запись — `readSetting` / `writeSetting`
  (`server/utils/settings.ts`); форма значения — схема zod в `shared/` для каждого ключа
- ключи: `lunch` — настройки дневного меню (`shared/lunch.ts`), `banquet` — калькулятора
  банкета (`shared/catalog.ts`), `group` — запроса группы (`shared/group-menus.ts`), `hours` и `contacts` — часы и контакты
  (`shared/contacts.ts`), `sections`, `notifications`, `events` — настройки сайта
  (`shared/site-settings.ts`); недостающее в базе берётся из значения по умолчанию
- «показывать меню дня» хранится в `sections.lunch`, экран дневного меню читает и пишет туда же
- строку часов для подвала («Открыто: пн–чт 11.00–18.00, …») собирает `hoursLine(week, locale)`
- даты без времени — строкой «2026-11-09», «сегодня» — по Таллину (`shared/dates.ts`)

## Материалы

- новости, мероприятия и страницы — одна таблица `materials` с типом (5.7), переводы —
  `material_translations` (заголовок, адрес, коротко, текст, у новости — хэштеги и цитата), у мероприятия — `material_events`
- состояние хранится тремя значениями (черновик, на сайте, в архиве), а «запланировано»
  и «прошедшее — в архив» выводит `materialStatus` (`shared/materials.ts`): по расписанию
  ничего не переключается
- где показывать (8.5) — `materials.locales`; это не перевод: язык без перевода, но включённый,
  покажет эстонский текст
- адрес свой у каждого языка, на языке не повторяется (уникальный индекс `locale + slug`);
  пустой собирается из заголовка (`shared/slug.ts`), страницы не берут адреса разделов
- дата выхода в форме — по Таллину (`<input type="datetime-local">`), в базе — момент времени;
  перевод — `fromTallinnLocal` / `toTallinnLocal` (`shared/dates.ts`)
- текст — редактор TipTap (`app/components/AdminRichText.vue`), в базе HTML;
  сервер чистит его по белому списку (`server/utils/rich-text.ts`, sanitize-html),
  картинки в тексте — только загруженные к нам (`/uploads/…`)

## Экскурсионные программы

- `tours` и `tour_translations` (`server/db/schema/tours.ts`, миграция 0023 — с пятью программами
  заказчицы); типы и проверка — `shared/tours.ts`, сервер — `server/utils/tours.ts`;
- API админки: `GET`/`POST /api/admin/tours`, `PUT`/`DELETE /api/admin/tours/:id`,
  `PATCH …/:id/visibility`, `PUT /api/admin/tours/order`; право «Экскурсионные программы» (`tours`)
- на сайт — в `GET /api/site/services` (`tours`: «на сайте», в порядке админки, тексты на языке страницы):
  карточки и заявка — `/excursions` (`pages/excursions.vue`), на «Услугах» — постоянный текст с фото и кнопкой (23.12.2026); подписи — `useTourText`
- заявка «Экскурсия»: тема `program` + `programId`; в заявке программа снимком (`details.program`),
  её можно переименовать или удалить. Старые темы `exhibition`, `secrets` — только для показа старых заявок

## Заявки

- одна таблица `requests` на все виды: `table`, `banquet`, `group`, `lunch`, `tour`, `event`
  (`server/db/schema/requests.ts`); номера с 1001. Общее — колонками, своё у вида — `details`,
  расчёт банкета, группы, обеда — снимком цен в `calc`, «как пришла» — `original`
- проверка данных из формы и правки — `shared/requests.ts` (`requestInputSchema`, `requestPatchSchema`),
  одна для форм сайта и админки; какое право открывает вид — `requestSection`
- `createRequest`, `setRequestStatus`, `updateRequest` — `server/utils/requests.ts`; цены считает сервер,
  с сайта без согласия на обработку заявку не принимает (8.1), каждое действие — строка в `request_history`
- API админки: `GET /api/admin/requests` (только виды, которые сотруднику видны — `requestTypesFor`),
  `GET` и `PUT /api/admin/requests/:id` (поля, статус и пояснение одним запросом — `saveRequest`;
  нужен «правит» на раздел вида — `requireRequestAccess`)
- тестовые заявки (почты `*@peetritoll.test`, от имени тестового админа):
  `docker compose exec app npx nuxi task run seed:requests`. Новую задачу dev-сервер видит после перезапуска
- формы сайта проверяются ещё в браузере (8.6, 16.11.2026): правила — атрибутами поля (`required`,
  `type="email"`, `min`/`max`, `data-check="phone"` / `"contact"`), разбор — `app/utils/form-check.ts`,
  когда показывать — `useFormCheck(formEl, issues)` (`fc.check()` перед отправкой, `fc.error('name')`
  в `<FieldError>`). Ключ поля — `name`, как поле на сервере: ошибки сервера встают под тем же полем.
  Тексты — `form.check.*`. Та же логика в прототипе — блок «Проверка форм» в `js/main.js`

## Магазин

- схема — `server/db/schema/shop.ts`, правила и подписи — `shared/shop.ts`
- категория (переводы, порядок, «скрыта», описания для главной — `descriptions` по языкам, только
  на своём языке, без подстановки русского) → товар (категория, состояние, языки показа — 8.5,
  переводы, фото) → **варианты** (то, что кладут в корзину: физический или цифровой, цена,
  остаток, получение, подпись) → файлы цифрового варианта по языкам (`product_files`, закрытая папка)
- начальный каталог из прототипа (только в пустой магазин):
  `docker compose exec app npx nuxi task run seed:shop`; данные — `server/db/seed/shop.json`
- API админки: `GET /api/admin/shop` (товары, категории, настройки, раздел), `PATCH /api/admin/products/:id/locales`,
  категории — `/api/admin/shop/categories` (POST, PUT/DELETE `:id`, PUT `order`, PUT `:id/descriptions`), `PUT /api/admin/shop/settings`,
  `PUT /api/admin/shop/section`; право — раздел «Товары» (`products`)
- карточка товара сохраняется целиком (`saveProduct`, `server/utils/products.ts`): переводы и фото заменяются,
  варианты — по номеру (новые добавляются, пропавшие удаляются вместе с файлами)
- файлы цифровых вариантов — `server/utils/product-files.ts`: закрытая папка `NUXT_FILES_DIR`
  (по умолчанию `./storage/files`, в Docker — том `files`), наружу не раздаётся. Загрузка —
  `PUT /api/admin/products/:id/variants/:variantId/files/:locale?name=…`, тело — сам файл, пишется
  на диск потоком (до 500 МБ, `productFileTypes` в `shared/shop.ts`); скачать из админки —
  `GET /api/admin/products/:id/files/:fileId`
- заказы — `server/utils/orders.ts`, правила — `shared/orders.ts`

### Оплата SumUp

Hosted Checkout (5.3 в требованиях): покупатель платит на странице SumUp, карточные данные к нам не попадают.

- ключи в `app/.env`: `NUXT_SUMUP_API_KEY` (секретный, `sup_sk_…`) и `NUXT_SUMUP_MERCHANT_CODE`.
  В разработке — песочница: кабинет SumUp → «Arendaja sätted» → «Liivakastid», там же «API-võtmed».
  Без ключей онлайн-оплаты нет — заказ «ждёт оплаты», оплату согласуют вручную, как раньше
- клиент SumUp — `server/utils/sumup.ts`, ход оплаты — `server/utils/order-payment.ts`:
  «Оформить» → `POST /api/site/orders` сохраняет заказ и отдаёт `payUrl` → браузер уходит на SumUp →
  «Back to merchant website» → `/order-done` спрашивает статус (`syncPayment`) → «Оплачен», письмо и Telegram
- уведомление SumUp — `POST /api/site/orders/sumup` (статусу в нём не верим, переспрашиваем SumUp);
  локально не доходит, нужно только на сервере
- «Оплатить ещё раз» — `POST /api/site/orders/pay { id }`: прошлый платёж закрывается, новый — `PT-<заказ>-<попытка>-<случайный хвост>`
- не оплачен за час — отменяется, остаток возвращается: задача `orders:expire` сама раз в 10 минут;
  вручную — `curl -X POST localhost:3000/_nitro/tasks/orders:expire`
- письма покупателю — `server/utils/order-letters.ts` (тексты ru/et/en в коде, на языке заказа; ответ —
  на почту для заявок): «оплачен» — сам после SumUp; «принят» — при оформлении, только без ключей SumUp;
  «оплачен», «готов к выдаче», «отправлен» (с трек-номером), «отменён» — при смене статуса в админке,
  если стоит галочка «Сообщить покупателю». Что ушло — в истории заказа; в разработке — в Mailpit
- цифровые покупки (7.4) — `server/utils/downloads.ts`, таблица `order_downloads`: после оплаты по ссылке
  на каждую цифровую строку, прямо в письме «оплачен». Ссылка — страница `/<язык>/download/<ключ>`
  (не индексируется, открытие не тратит скачиваний), файл — `GET /api/site/download/<ключ>/file`.
  30 дней и до 5 скачиваний (`DOWNLOAD_LINK_DAYS`, `DOWNLOAD_MAX` в `shared/orders.ts`); в базе — только
  отпечаток ключа. «Выслать ссылки повторно» — `POST /api/admin/orders/:id/links { email }`: старые стираются.
  Отмена заказа — ссылки перестают работать. Скачивания — в истории заказа
- тестовая карта песочницы: `4200 0000 0000 0091`, срок — любая будущая дата, CVV — любые 3 цифры.
  Оплата тестового заказа шлёт настоящее сообщение в Telegram

## Уведомления

- о каждой новой заявке — письмо на «почту для заявок» из «Настроек сайта» (Reply-To — почта гостя,
  ответ уйдёт ему) и сообщение в канал Telegram, если бот настроен (5.4). К банкету и группе — Excel
  с расчётом и пустыми колонками для ответа (7.1), на языке гостя (`requests.locale`; нет перевода блюда —
  эстонский, нет и его — любой), само письмо — по-русски. Код — `server/utils/request-notify.ts`,
  письмо — `mailer.ts` (nodemailer, SMTP), Telegram — `telegram.ts` (Bot API), Excel — `request-excel.ts`
- отправка после сохранения заявки: если письмо не ушло, заявка остаётся, в её истории — причина
- письма гостю (покупателю, ссылки на скачивание, подтверждение подписки) — HTML в стиле сайта:
  `server/utils/mail-layout.ts`. Письмо описывается блоками (абзац, состав заказа, «что — значение»,
  ссылки с кнопкой «Скачать», кнопка), `renderLetter` собирает HTML и текстовую версию, `sendLetter`
  отправляет с логотипом вложением (`server/assets/mail/logo.png`, `cid:logo` — уменьшенный `footer.png`).
  Вёрстка таблицами со встроенными стилями; шрифты сайта — где почта их грузит, иначе Georgia и Arial.
  Письма персоналу — текстом, как были. Посмотреть вид — письмо в Mailpit, вкладка HTML
- письма гостю по заявкам — `server/utils/request-letters.ts` (тексты ru/et/en в коде, на языке заявки;
  только если гость оставил e-mail): «принята» — сразу после формы на сайте (`createRequest`, внесённые
  вручную — без письма); «подтверждена», «отменена», «изменения по заявке» (дата, время, гости) — при
  сохранении карточки, только если сотрудник отметил «Сообщить гостю» (`notifyGuest: true`, по умолчанию
  снята — заявки подтверждают лично). Какое письмо — общее
  правило `requestLetterOnSave` в `shared/requests.ts` (им же карточка решает, показывать ли галочку).
  Телефон в подвале письма — из «Контактов». Что ушло — в истории заявки
- в разработке письма ловит **Mailpit** из `docker-compose.yml`: все письма — на http://localhost:8025,
  наружу ничего не уходит; хранит последние 500 в томе `mailpit`
- проверить письмо и Telegram одной заявкой: `curl -X POST localhost:3000/_nitro/tasks/seed:requests -d '{"payload":{"force":true,"one":true}}'`
  (бронь стола на `@peetritoll.test`). В разработке Nuxt сам читает `app/.env` — после правки
  `.env` достаточно `docker compose restart app`
- на боевом сервере — настоящий SMTP в `.env`: `NUXT_SMTP_HOST`, `NUXT_SMTP_PORT`, `NUXT_SMTP_USER`,
  `NUXT_SMTP_PASS`, `NUXT_SMTP_FROM` (см. `.env.example`)

### Бот Telegram и канал для заявок

- в «Настройках сайта» видно, подключён ли канал и как он называется (`/api/admin/settings/telegram`);
  ссылка «Вступить в канал» — из `NUXT_TELEGRAM_INVITE_URL` в `.env`, видна только тем, кто может
  менять настройки. В код и `.env.example` саму ссылку не класть: репозиторий публичный

1. В Telegram открыть **@BotFather** → `/newbot` → имя («Peetri Toll — заявки») и адрес бота,
   который кончается на `bot` (например, `peetritoll_requests_bot`). BotFather пришлёт **токен**
   вида `123456789:AA…` — это пароль бота: только в `.env`, не в чат и не в репозиторий.
2. Создать канал: меню → «Создать канал» → название «Peetri Toll — заявки», тип **частный**.
3. Добавить бота администратором канала: канал → «Администраторы» → «Добавить администратора» →
   найти бота по адресу → оставить право **«Публикация сообщений»**, остальные можно снять.
4. Узнать номер канала: написать в канал любое сообщение и открыть в браузере
   `https://api.telegram.org/bot<ТОКЕН>/getUpdates` — в ответе `"channel_post"` → `"chat"` → `"id"`,
   число вида `-1001234567890` (с минусом). Если пусто — отправить в канал ещё одно сообщение и обновить.
5. В `app/.env`: `NUXT_TELEGRAM_BOT_TOKEN=…` и `NUXT_TELEGRAM_CHAT_ID=-100…`,
   затем `docker compose up -d` (контейнер перечитает `.env`).
6. Заказчицу и сотрудников — подписчиками канала (по ссылке-приглашению из настроек канала).
7. Токен утёк — в @BotFather `/revoke`, новый токен — в `.env`.

## Лиды

- `leads` и `lead_tags` (`server/db/schema/leads.ts`), у заявки — `lead_id`. Правила — `shared/leads.ts`
- новая заявка привязывается к контакту в той же транзакции — `linkRequestToLead` (`server/utils/leads.ts`):
  по почте, без почты — по телефону (`phoneKey`, только цифры), иначе новый контакт. Новая почта
  с чужим телефоном — новый контакт и «возможный дубль», не склейка
- автотег по виду заявки — `autoTagFor`; согласие на рассылку переносится только из заявки с сайта,
  в админке его можно снять (`marketingOff`), но не включить
- новые (16.12.2026): `leads.new_at` — с какого момента контакт ждёт внимания, null — просмотрен. Ставит
  `upsertLead` по `notice`: `contact` — только новому контакту (заявка, заказ), `message` — и знакомому
  («Написать нам» в базе не хранится), `none` — внёс сотрудник; у подписки — `confirmSubscription`. Счётчик —
  `nav-counts`, снять — `POST /api/admin/leads/seen { ids }` (право — правка лидов), его шлёт карточка при открытии
- привязать заявки без контакта (заведённые до лидов): `npx nuxi task run leads:link-requests`
- выгрузка в Excel (этап 5, слой 1): `POST /api/admin/leads/export { ids }` — номера присылает список,
  выгружается то, что видно с фильтрами; файл собирает `server/utils/leads-excel.ts` (exceljs). Право — правка лидов
- отписка (этап 5, слой 2): у лида постоянный `unsubscribe_key` (uuid). Ссылка в тексте письма — страница
  `/<язык>/unsubscribe?key=…` с кнопкой (`unsubscribePageUrl`); почтовым программам — заголовки
  `List-Unsubscribe` и `List-Unsubscribe-Post` (`unsubscribeHeaders`, RFC 8058). Оба пути — `POST /api/site/unsubscribe`,
  только POST: сканеры писем открывают ссылки сами. Отписка ставит рассылку «нет» с источником
  «отписка по ссылке из письма» (`server/utils/subscriptions.ts`)
- рассылка (этап 5, слой 3): `/admin/newsletters`, право `newsletter`. Таблица `newsletters` (`server/db/schema/newsletters.ts`),
  правила и типы — `shared/newsletters.ts` (на каком языке получит — `newsletterLocaleFor`), сервер — `server/utils/newsletters.ts`:
  письмо собирает `newsletterLetter` (блок `unsubscribe` в `mail-layout.ts`), просмотр — `POST /api/admin/newsletters/preview`,
  пробное себе — `POST /api/admin/newsletters/:id/test`
- отправка (слой 4): `POST /api/admin/newsletters/:id/send` фиксирует получателей в `newsletter_sends`
  (рассылка «да» и e-mail; нет текста на его языке — эстонский, нет и его — «пропущено») и ставит письмо «Отправляется». Очередь шлёт
  `processNewsletterQueue` — сразу первую порцию и дальше задача `newsletters:send` каждую минуту
  (`nitro.scheduledTasks`); размер порции — `NUXT_NEWSLETTER_PER_MINUTE` (60). Перед письмом — проверка, что
  человек не отписался. Журнал — `GET …/:id/sends`, «Повторить неудачные» — `POST …/:id/retry`.
  В разработке все письма ловит Mailpit; вручную порция — `curl -X POST localhost:3000/_nitro/tasks/newsletters:send`

## Сводка

- `/admin/summary` (8.10): графики и таблицы за год со сравнением с прошлым — у текущего года
  с тем же отрезком (1 января — сегодня). Только заявки и заказы из базы, посетителей считает GA
- счёт — `buildSummary` (`shared/summary.ts`, тесты — `tests/summary.test.ts`); строки из базы с учётом
  прав — `loadSummary` (`server/utils/summary.ts`); `GET /api/admin/summary?year=2026`. Заявки — только
  видов, доступных сотруднику, магазин — с правом `orders`; в ответе только числа
- столбцы — `AdminBarChart` (наведение — подсказка, «Таблицей», прошлый год светлым), стили — блок
  «Сводка: графики» в `admin.css`
- откуда пришёл гость — колонка `attribution` у `requests` и `orders` (миграция 0028): UTM, домен,
  страница входа. Браузер запоминает при первом заходе в памяти вкладки (`plugins/attribution.client.ts`,
  `useAttribution`), без cookies и localStorage; формы шлют его с заявкой и заказом, сервер принимает
  через `parseAttribution` — испорченное не мешает заявке. Канал для сводки — `channelOf`
  (`shared/attribution.ts`): UTM, иначе домен по известному списку, иначе «Прямой заход»; ручные —
  «Внесены вручную», до 01.12.2026 — «Нет данных»

## Авторы «Музея»

- раздел «Авторы» в админке (7.2, слой 1 — 04.12.2026), право `authors`. Таблицы `authors` (адрес, порядок,
  языки показа `locales`, портрет), `author_translations` («Об авторе» на языке), `author_blocks` (разделы по
  порядку: `works`, `shows`, `records`, `video`, `books`, `text`; тексты раздела — jsonb по языкам) и
  `author_block_items` (картина или афиша, запись YouTube, книга — товар магазина)
- типы, проверка и `youtubeId` (id из любой ссылки) — `shared/authors.ts`; загрузка и сохранение целиком
  (блоки и элементы заменяются) — `server/utils/authors.ts`; API — `/api/admin/authors` (список, создание,
  сохранение, удаление, `order`, `books` — товары для блока «Книги»). HTML рассказа и разделов —
  `cleanRichText`; портреты, обложки, картины и картинки в текстах учтены в `media:cleanup`
- форма — `AdminAuthorForm`: язык один на всю форму, разделы и элементы — перетаскиванием, картины и афиши
  можно загрузить пачкой. Разделы сворачиваются (у сохранённого автора — свёрнуты, в заголовке — что внутри);
  раздел с ошибкой при сохранении раскрывается сам
- перенос из кода: `docker compose exec app npx nuxi task run seed:authors` — заводит автора, только если
  адрес свободен
- сайт (слой 2): «Музей» — `/api/site/authors`, страница `/authors/<slug>` — `/api/site/authors/item`
  (`loadSiteAuthors`, `loadSiteAuthor`; книги — `loadSiteShopCards`), страница — `pages/authors/[slug].vue`;
  пустые разделы сервер не отдаёт (`isEmptyBlock`), тексты — `pickLocalized`. Выключен на языке или «Музей»
  скрыт — 404. Карта сайта — авторы из базы. Все авторы, и Малютина, — на этих блоках (слой 3); в коде
  (`app/utils/museum.ts`, переводы) авторов больше нет — только книги издательства «Музея»

## Галерея

- `gallery_categories` и `gallery_photos` с переводами (название категории, подпись фото — она же alt);
  четыре категории из прототипа заводит миграция 0010
- порядок фото один на всю галерею (`sort`); перестановка на вкладке категории вписывается
  на места её фото в общем списке; первое видимое фото — обложка блока на сайте
- фото добавляется в два шага: картинка в `media` (`POST /api/admin/media`), затем
  `POST /api/admin/gallery/photos { mediaId, categoryId }`
- на сайте — раздел «03 Галерея» страницы «Ресторан» (`server/utils/site-restaurant.ts`)
- картинки прототипа в галерею (пока нет своих): `curl -X POST 127.0.0.1:3000/_nitro/tasks/seed:gallery`;
  данные — `server/db/seed/gallery.json`, файлы — `public/images`; уже добавленные пропускает

## Картинки

- таблица `media` и файлы на диске в `NUXT_UPLOADS_DIR` (в Docker — том `uploads`, отдельно от кода);
  в базе — папка и размеры, адреса собирает `shared/media.ts`
- загрузка: `POST /api/admin/media` (multipart, поле `file`) — JPG / PNG / WebP до 15 МБ,
  от 600 px по длинной стороне; уменьшается в WebP: 320, 800 и исходная ширина до 1600
- раздача: `/uploads/2026/11/<id>/800.webp`, кэш на год (новая картинка — новая папка)
- в формах — компонент `AdminImageUpload` (`v-model:image`, `v-model:legacy`)
- фото блюд начального меню (`seed:menu`) скачиваются со старого сайта сразу при заполнении
- уборка: картинки, ни к чему не привязанные дольше суток, удаляются сами каждую ночь в 04:00 —
  задача `media:cleanup` (`server/utils/media-cleanup.ts`); на диске — и папки без записи в базе.
  Вручную, только посмотреть: `docker compose exec app npx nuxi task run media:cleanup --payload '{"dryRun":true}'`.
  Новое место, где хранится ссылка на картинку, — добавить в `usedMediaIds`, иначе уборка его не увидит
- обложки книг издательства из SumUp-магазина — первым фото книги (книги с фото пропускает):
  `docker compose exec app npx nuxi task run media:import-book-covers`

## API

- админские запросы — `/api/admin/**`, права проверяет каждый обработчик (см. выше)
- данные от браузера проверяет схема zod — одна на сервер и форму (`shared/menu.ts`),
  на сервере `readBodyWith(event, схема)` (`server/utils/validate.ts`)
- текст ошибки для человека — в `message`, не в `statusMessage`: там кириллица портится;
  в браузере его достаёт `apiErrorMessage(e, 'запасной текст')` (`app/utils/api-error.ts`)
- `$fetch` с адресом из вариантов — с явным типом ответа `$fetch<unknown>(…)`,
  иначе типизация маршрутов Nuxt падает с TS2321

## База

- схема — `server/db/schema/`, по файлу на область (`users.ts`, `menu.ts`), собирается в `index.ts`
- тексты на трёх языках — таблицы `*_translations`, строка на язык; какой показать —
  `pickTranslation` в `shared/locales.ts` (язык страницы → эстонский → любой имеющийся)
- деньги — целым числом в центах (`price_cents`)
- начальное наполнение основного меню из прототипа (только в пустую базу):
  `docker compose exec app npx nuxi task run seed:menu`; данные — `server/db/seed/menu.json`
- `npm run db:generate` — SQL-миграция из изменений схемы (`server/db/migrations`)
- `npm run db:migrate` — применить миграции
- `npm run db:studio` — просмотр базы в браузере

## Проверки

```bash
npm run lint           # ESLint: ошибки и подозрительный код
npm run format:check   # Prettier: оформление
npm run typecheck      # TypeScript
npm test               # тесты бизнес-логики (Vitest): права, заявки, лиды, цены — app/tests/
```

Исправить автоматически: `npm run lint:fix` и `npm run format`.

- ESLint — базовые рекомендованные правила для JS, TypeScript и Vue (`@nuxt/eslint`),
  правила оформления выключены (`eslint-config-prettier`): ими занимается Prettier.
- Prettier — настройки по умолчанию, кроме трёх: без точек с запятой, одинарные кавычки,
  строка до 100 символов (`.prettierrc.json`).
- Стили в `app/assets/css` Prettier не трогает: они перенесены из прототипа как есть
  и сверяются с ним построчно (`.prettierignore`).
- WebStorm: Settings → Languages & Frameworks → JavaScript → Prettier → «Automatic Prettier
  configuration» и «Run on save»; ESLint там же, «Automatic ESLint configuration».

## Google Analytics

- ID — `NUXT_PUBLIC_GA_ID` (боевой — `G-3HY2T69DN7`, задать только на сервере). Пусто — GA нет, баннера
  согласия и «Настроек cookies» в подвале тоже, CSP без доменов Google
- согласие — cookie `pt_consent` (`all` / `necessary`, полгода), `useConsent`; баннер — `CookieBanner`
  (в макете сайта, вид — как `.consent` прототипа), «Настройки cookies» в подвале открывают его снова
- `plugins/analytics.client.ts`: скрипт Google ставится только после «Принять» (Consent Mode v2, базовый
  режим, реклама запрещена); просмотры — сами, на каждую смену страницы; адрес — `cleanPageLocation`
  (только метки UTM, ключ скачивания заменён), админка не отправляется. Отказ — `consent update` и
  удаление `_ga`, `_ga_<ID>`. Правила — `shared/analytics.ts`, тесты — `tests/analytics.test.ts`
- события — `useNuxtApp().$track(имя, параметры)` (без согласия — ничего): `generate_lead` с `form`
  (формы заявок и «Написать нам»), `sign_up`, `contact_click` и `directions_click` (сам по ссылкам `tel:`,
  `mailto:`, картам и `data-track="directions"`), `view_item`, `add_to_cart`, `begin_checkout`, `purchase`,
  `video_start`, `audio_play`, `page_not_found`
- проверить у себя — с ненастоящим ID, не с боевым: временный файл compose с
  `NUXT_PUBLIC_GA_ID: G-TEST000000` для `app` и `docker compose -f docker-compose.yml -f <файл> up -d app`;
  после — `docker compose up -d app`. Что ушло — `window.dataLayer` в консоли
- в GA: ключевые события — `generate_lead`, `contact_click`, `directions_click`, `sign_up`, `purchase`;
  хранение данных — 14 месяцев; свой трафик — фильтр внутреннего трафика; связь с Search Console

## Безопасность

Решения и что осталось на сервер — 8.7 в требованиях.

- `server/middleware/0.security.ts` — на каждом ответе заголовки безопасности (CSP, nosniff,
  X-Frame-Options, Referrer-Policy, Permissions-Policy, COOP; HSTS — когда адрес сайта на https).
  Изменяющие запросы к `/api/**` с чужого сайта — 403 (по `Sec-Fetch-Site` / `Origin`; curl и SumUp
  их не шлют и проходят). Размер тела: `/api/site/**` — до 100 КБ, остальное — до 2 МБ, загрузки —
  свои пределы. Новый внешний ресурс (скрипт, шрифт, картинка с чужого адреса) — добавить в CSP там же.
  Сейчас снаружи: шрифты Google, обложки книг `images.sumup.com`, заставки `i.ytimg.com`, проигрыватель
  `www.youtube-nocookie.com` (frame-src); с `NUXT_PUBLIC_GA_ID` — домены Google Analytics (скрипт
  `www.googletagmanager.com`, отправка — `*.google-analytics.com`, `*.analytics.google.com`)
- адрес гостя для ограничений — `clientIp(event)` (`server/utils/client-ip.ts`), не `getRequestIP`:
  на сервере за прокси нужен `NUXT_TRUST_PROXY=1`, без прокси — не включать
- вход: `server/utils/login-limit.ts` — 5 неудач на почту с адреса и 20 с адреса за 15 минут
- файлы цифровых товаров проверяются по первым байтам (`fileMatchesType` в `shared/shop.ts`)

## SEO

Решения и что впереди (переадресации со старого сайта) — 8.8 в требованиях.

- на каждой публичной странице — `useSeo(() => ({ … }))` (`app/composables/useSeo.ts`): заголовок,
  описание, превью для соцсетей (Open Graph), `noindex` у служебных страниц. hreflang, canonical
  и `og:locale` ставит макет `layouts/default.vue` из i18n. Новая страница — тоже через `useSeo`,
  не `useHead({ title })`
- разделы сайта: заголовок — из переводов страницы, описание — `seo.<раздел>` в `i18n/locales/*.json`
- новости, мероприятия, страницы и товары: у перевода поля `seo_title` и `seo_description`
  (миграция 0026), в админке — «Для поисковиков». Пусто — сервер собирает сам (`shared/seo.ts`:
  `autoDescription` — «Коротко», иначе начало текста; у товара `productAutoDescription`), до 160 знаков
- общая картинка превью — `public/images/og-default.jpg` (1200 × 630)
- `robots.txt` собирает сервер (`server/routes/robots.txt.get.ts`): закрывает `/admin` и `/api/`,
  ссылка на карту сайта — полным адресом. Страницы с `noindex` в нём не закрывать
- карта сайта `/sitemap.xml` (`server/routes/sitemap.xml.get.ts`) — из базы при запросе, кэш на час:
  что входит — `server/utils/sitemap.ts`, список разделов и XML — `shared/sitemap.ts`. Только то, что
  гость видит (раздел включён на языке, материал или товар опубликован и на этом языке есть свой
  перевод). Новый раздел сайта — строкой в `sitemapSections`
- разметка schema.org (JSON-LD) — `useJsonLd(({ base, url }) => [...])` (`app/composables/useJsonLd.ts`),
  что писать — `shared/schema-org.ts`. Ресторан на главной, в «Ресторане» и «Контактах», музей
  в «Музее» — `useVenueLd('restaurant' | 'museum')` (адрес и часы из «Контактов»); меню, мероприятие,
  новость, товар, «хлебные крошки» — на своих страницах. Проверять — Google Rich Results Test
  после запуска (локальный адрес он не откроет)
- общий `noindex` в `nuxt.config.ts` снимаем перед запуском
