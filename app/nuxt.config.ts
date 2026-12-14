// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  modules: ['@nuxt/eslint', '@nuxtjs/i18n', 'nuxt-auth-utils'],

  // Дизайн из прототипа. admin.css тоже глобальный: его правила с префиксом adm-
  // и включаются классом adm-body, который ставит макет админки.
  css: ['~/assets/css/style.css', '~/assets/css/admin.css'],

  app: {
    head: {
      meta: [
        // Убрать только перед запуском, как и в прототипе
        { name: 'robots', content: 'noindex' },
      ],
      link: [
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Kurale&family=Lora:ital,wght@0,400;0,500;0,700;1,400&family=Source+Sans+3:wght@400;600&display=swap&subset=cyrillic,latin-ext',
        },
      ],
    },
  },

  // Языки (5.1 в требованиях): у всех публичных страниц префикс /et, /en, /ru,
  // адрес после префикса один для всех языков (/et/menu, /en/menu, /ru/menu).
  // Админка — без префикса: в её страницах defineI18nRoute(false).
  i18n: {
    strategy: 'prefix',
    defaultLocale: 'et',
    locales: [
      // label — подпись на кнопке переключателя, как в прототипе
      { code: 'et', language: 'et', name: 'Eesti', label: 'EE', file: 'et.json' },
      { code: 'en', language: 'en', name: 'English', label: 'EN', file: 'en.json' },
      { code: 'ru', language: 'ru', name: 'Русский', label: 'RU', file: 'ru.json' },
    ],
    // Язык браузера смотрим только на «/»: туда, где он есть среди наших, иначе /et/.
    // Перенаправление 302 (по умолчанию). Выбор гостя запоминаем в cookie.
    detectBrowserLanguage: {
      redirectOn: 'root',
      useCookie: true,
      cookieKey: 'i18n_lang',
      fallbackLocale: 'et',
    },
    // Абсолютные адреса для hreflang и canonical: NUXT_PUBLIC_I18N_BASE_URL
    baseUrl: '',
  },

  // Значения подставляются из переменных окружения NUXT_*:
  // NUXT_DATABASE_URL → runtimeConfig.databaseUrl
  // NUXT_APP_SECRET → секрет приложения, из него шифруется cookie сессии админки
  runtimeConfig: {
    databaseUrl: '',
    // NUXT_TRUST_PROXY=1 — сервер за обратным прокси (Caddy, nginx): адрес гостя для ограничения
    // частоты — из X-Forwarded-For (server/utils/client-ip.ts). Без прокси не включать (8.7)
    trustProxy: false,
    // NUXT_UPLOADS_DIR → папка с загруженными картинками (в Docker — том uploads)
    uploadsDir: './storage/uploads',
    // NUXT_FILES_DIR → закрытая папка файлов цифровых товаров (в Docker — том files), наружу не раздаётся
    filesDir: './storage/files',
    // Отправка писем (nodemailer, SMTP). NUXT_SMTP_HOST, NUXT_SMTP_PORT, NUXT_SMTP_USER, NUXT_SMTP_PASS,
    // NUXT_SMTP_FROM. В разработке — Mailpit из docker-compose.yml; без хоста письма не отправляются
    smtp: {
      host: '',
      port: 587,
      user: '',
      pass: '',
      from: 'Peetri Toll <noreply@peetritoll.ee>',
    },
    // Рассылка подписчикам (этап 5): сколько писем в минуту — NUXT_NEWSLETTER_PER_MINUTE.
    // Почтовые сервисы режут массовую отправку разом; на боевом — по лимиту сервиса заказчицы
    newsletter: {
      perMinute: 60,
    },
    // Уведомления о заявках в канал Telegram (5.4): NUXT_TELEGRAM_BOT_TOKEN, NUXT_TELEGRAM_CHAT_ID.
    // Пусто — Telegram пропускаем, письмо уходит всё равно. NUXT_TELEGRAM_INVITE_URL — ссылка-приглашение
    // в канал для «Настроек сайта» (14.12.2026); в коде её нет: репозиторий публичный
    telegram: {
      botToken: '',
      chatId: '',
      inviteUrl: '',
    },
    // Оплата SumUp Hosted Checkout (5.3): NUXT_SUMUP_API_KEY (секретный, sup_sk_…) и
    // NUXT_SUMUP_MERCHANT_CODE. Пусто — онлайн-оплаты нет, заказ «ждёт оплаты» (оплату согласуют вручную)
    sumup: {
      apiKey: '',
      merchantCode: '',
    },
    session: {
      name: 'pt_admin',
      // Без «Запомнить меня» — 12 часов (рабочий день); с ним — 30 дней (server/api/auth/login.post.ts)
      maxAge: 60 * 60 * 12,
      cookie: { sameSite: 'lax' },
    },
    public: {
      // Google Analytics (8.9): NUXT_PUBLIC_GA_ID=G-3HY2T69DN7 — только на боевом сервере.
      // Пусто (разработка) — GA не грузится и статистику не засоряет
      gaId: '',
    },
  },

  // Серверные задачи: создание владельца (server/tasks/users/create-owner.ts)
  nitro: {
    experimental: { tasks: true },
    // Раз в 10 минут — отменить заказы, не оплаченные за час (server/tasks/orders/expire.ts);
    // каждую ночь в 04:00 — убрать картинки без привязки (server/tasks/media/cleanup.ts)
    scheduledTasks: {
      '*/10 * * * *': ['orders:expire'],
      '0 4 * * *': ['media:cleanup'],
      // Каждую минуту — следующая порция рассылки (server/tasks/newsletters/send.ts)
      '* * * * *': ['newsletters:send'],
    },
  },

  // Плавный переход между страницами (14.11.2026, как в прототипе): Nuxt оборачивает смену
  // страницы в document.startViewTransition, вид перехода — ::view-transition-* в style.css.
  // При «уменьшить движение» Nuxt переход не запускает
  experimental: { viewTransition: true },

  typescript: {
    strict: true,
    // Конфиги инструментов в корне app/ выполняются в Node, а не в Nuxt:
    // добавляем их в node-проект TypeScript вместе с типами Node (process и т. п.)
    nodeTsConfig: {
      include: ['../drizzle.config.ts'],
      compilerOptions: { types: ['node'] },
    },
  },
})
