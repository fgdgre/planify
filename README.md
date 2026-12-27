# Planify

Planify — це веб-застосунок для продуктивного керування календарем. Він створений для користувачів, які мають кілька розкладів і хочуть бачити Google Calendar події, власні події та нотатки в одному зручному просторі.

Демо: [https://planiifyy.netlify.app/](https://planiifyy.netlify.app/)

## Огляд

Planify допомагає зменшити хаос у плануванні завдяки об'єднанню зовнішніх календарів і власного процесу планування користувача. Ідея продукту проста: користувач має бачити свій день, створювати власні події, додавати до них контекст через нотатки та легко розрізняти джерела подій.

Продукт корисний для студентів, фрилансерів, невеликих команд і спеціалістів, які користуються кількома календарями: особистим, робочим, університетським або іншими.

Чому і як влаштований Planify: [`knowledge/`](knowledge/README.md). Пошук: `pnpm kb find <питання>`.

## Бізнес-функції

- Повноцінний єдиний календар для внутрішніх Planify-подій і синхронізованих Google Calendar подій.
- Підключення Google-акаунтів через OAuth, із підтримкою до трьох акаунтів.
- Синхронізація подій із Google Calendar у базу даних застосунку.
- CRUD для внутрішніх подій: створення, редагування, видалення, all-day події та події з конкретним часом.
- Робота з календарем через click-to-create, drag-based time selection, drag-and-drop та resize.
- Перегляд календаря у форматах day, week, month grid і month agenda.
- Модуль нотаток для збереження контексту поза календарною сіткою.
- Прив'язка нотаток до подій, включно зі створенням нотатки під час створення події.
- Модальне вікно деталей події з часом, локацією, організатором, посиланням на джерело, описом і прив'язаними нотатками.
- Налаштування підключених Google-акаунтів і кольорів для різних календарних джерел.
- Авторизація, захищені маршрути застосунку, підтвердження email, маршрут для скидання пароля, сторінка політики приватності та сторінка умов використання.

## Технічні функції

- Nuxt 4 single page application на Vue 3 та TypeScript.
- Supabase Auth для email/password авторизації та керування сесією.
- Supabase Postgres для користувачів, налаштувань, Google-акаунтів, календарів, подій і нотаток.
- Supabase Edge Functions для Google OAuth, оновлення токенів, отримання календарів і синхронізації подій.
- Інтеграція з Google Calendar API через OAuth scopes.
- MCP-сервер (`supabase/functions/mcp`): AI-асистент, якому користувач дав доступ, може читати події та нотатки, а з окремого дозволу в Settings змінювати нотатки й власні події Planify. Google-події він не змінює.
- Pinia stores для стану застосунку, календаря, нотаток, користувача, налаштувань та інтеграцій.
- ScheduleX calendar із підтримкою drag-and-drop, resize, current-time indicator і кількох режимів перегляду.
- Feature-Sliced Design: `app/widgets`, `app/features`, `app/entities` і `app/shared`; напрямок імпортів перевіряє `tests/unit/architecture.spec.ts`.
- Shared UI layer для кнопок, інпутів, модальних вікон, dropdown, toast, date picker та layout-компонентів.
- Zod schemas і локальні validation helpers для форм і API-відповідей.
- DOMPurify для безпечного рендерингу описів подій із зовнішніх календарів.
- Tailwind CSS 4 з reusable variants і utility-based styling.

## Поточний стан MVP

Поточний MVP — це unified calendar hub. На етапі планування також розглядалися AI email parsing і автоматичне виявлення дедлайнів, але реалізований фокус MVP свідомо звужений: підключити Google Calendar акаунти, синхронізувати події, показати все в одному календарі та дати користувачу керувати внутрішніми Planify-подіями з прив'язаними нотатками.

Календар уже має повний набір функцій, запланований для поточного MVP. Він підтримує кілька режимів перегляду, відображення Google-подій, CRUD для внутрішніх подій, створення подій кліком, вибір часу drag interaction, drag-and-drop оновлення, resize, деталі події та кольори для різних джерел.

## Зв'язок календаря і нотаток

Planify розглядає нотатки як контекст для планування. Нотатка може існувати окремо або бути прив'язаною до конкретної календарної події.

- `calendar_events` зберігає і синхронізовані Google-події, і внутрішні Planify-події.
- `note_events` прив'язує нотатки до подій: одна нотатка може мати кілька подій.
- Одна подія може мати кілька прив'язаних нотаток.
- Нотатку можна створити окремо на сторінці Notes і прив'язати до події.
- Нотатку також можна створити одразу під час створення нової події.
- У деталях події відображаються пов'язані нотатки.

Цей зв'язок робить застосунок не просто календарем: події відповідають на питання "коли", а нотатки — "що важливо пам'ятати".

## Сторінки

| Маршрут | Сторінка | Призначення |
| --- | --- | --- |
| `/` | Landing | Коротко представляє Planify і веде до app та legal pages. |
| `/login` | Login | Вхід через email і пароль. |
| `/signup` | Sign Up | Створення акаунта через Supabase Auth. |
| `/confirm` | Confirm Email | Обробка посилання підтвердження email. |
| `/forgot-password` | Forgot Password | Відправка листа для скидання пароля. |
| `/reset-password` | Reset Password | Маршрут для завершення reset flow. |
| `/app` | Dashboard | Захищена стартова сторінка застосунку. |
| `/app/calendar` | Calendar | Основна сторінка: єдиний календар із Google-подіями та внутрішніми подіями. |
| `/app/notes` | Notes | Створення і перегляд нотаток, включно з нотатками, прив'язаними до подій. |
| `/app/settings` | Settings | Підключення Google-акаунтів і кольори календарних джерел. |
| `/privacy-policy` | Privacy Policy | Опис використання і зберігання даних Google Calendar. |
| `/terms-of-service` | Terms | Умови використання сервісу. |
| `/ui` | UI Playground | Внутрішня сторінка для перевірки shared UI components. |

## Технічний стек

| Область | Технології |
| --- | --- |
| Frontend | Nuxt 4, Vue 3, TypeScript |
| State | Pinia, VueUse |
| UI | Tailwind CSS, Reka UI, Nuxt Icon, shared components |
| Calendar | ScheduleX, Temporal polyfill |
| Backend | Supabase Auth, Supabase Postgres, Edge Functions |
| Integrations | Google OAuth, Google Calendar API |
| Validation | Zod, custom validation helpers |
| Deployment | Netlify |

## Структура застосунку

```text
app/
  widgets/       Блоки, що поєднують кілька features: calendar, app-sidebar, dashboard, settings
  features/      User-facing features: auth, notes, settings, integrations, demo-tour, landing
  entities/      Domain-level модулі: calendar, user, google-account, sidebar, charts
  shared/        Reusable UI, toast, validation, constants, variants, API types, shared types
  pages/         Nuxt routes для landing, auth, legal pages та app
supabase/
  functions/     Edge Functions для Google OAuth і calendar syncing
```

## Модель даних

Planify використовує Supabase tables:

- `profiles`: профіль користувача.
- `google_accounts`: підключені Google-акаунти, metadata та OAuth tokens.
- `google_calendars`: календарі, знайдені в підключених Google-акаунтах.
- `calendar_events`: синхронізовані Google-події та внутрішні Planify-події, розділені через поля на кшталт `is_internal` і `google_account_id`.
- `notes`: нотатки користувача.
- `note_events`: зв'язки між нотатками та подіями.
- `settings`: користувацькі preferences, включно з кольорами джерел подій.
- `feedback`: відгуки користувачів із форми в Settings і рідкісного опитування на дашборді. Користувач може лише додати власний рядок (не більше 5 на добу); читати таблицю з браузера не можна.

## Напрям розвитку

Планування продукту визначило Planify як застосунок, який починається з надійного unified calendar, а з часом може вирости у smart planning assistant.

Поточний MVP:

- Підключення кількох Google Calendar акаунтів.
- Єдиний календарний інтерфейс.
- Створення і керування внутрішніми подіями.
- Нотатки, прив'язані до подій.
- Кольорові preferences для календарних джерел.

Майбутні ідеї:

- RSVP actions для Google invitations, якщо це дозволяють permissions.
- Hide/ignore external events усередині Planify без змін у Google Calendar.
- Email viewer для підключених Google-акаунтів.
- AI-assisted email parsing для виявлення дедлайнів і створення draft events.
- User-confirmed "add to calendar" flow для AI-detected deadlines.
- Conflict detection і smarter planning suggestions.

## Запуск через Docker

Потрібні лише Docker і Git. Одна команда піднімає застосунок, власну базу даних і приклади даних:

```bash
docker compose up
```

- Застосунок: `http://localhost:3000`, вхід `demo@planify.local` / `planify-demo-1`.
- Ключі не потрібні, і нічого не звертається до справжньої системи.
- Зайнятий порт 3000: `PLANIFY_PORT=3010 docker compose up`.
- Усі тести: `docker compose run --rm tests`. Готовий сайт як на Netlify: `docker compose up site` (`http://localhost:4173`).
- Почати з чистої бази: `docker compose down --volumes`.

Докладніше: `pnpm kb read tech.docker`.

## Запуск локально

Встановити залежності:

```bash
pnpm install
```

Запустити development server:

```bash
pnpm dev
```

Відкрити локальний застосунок:

```text
http://localhost:3000
```

Запустити type-check:

```bash
pnpm typecheck
```

Зібрати production build:

```bash
pnpm build
```

## Змінні середовища

Client-side змінні Nuxt:

```env
NUXT_PUBLIC_SUPABASE_URL=
NUXT_PUBLIC_SUPABASE_ANON_KEY=
NUXT_PUBLIC_AMPLITUDE_API_KEY=       # опційно: без ключа аналітика вимкнена
NUXT_PUBLIC_AMPLITUDE_SERVER_ZONE=   # опційно: US (типово) або EU, має збігатися з регіоном проєкту Amplitude
NUXT_PUBLIC_SENTRY_DSN=              # опційно: без DSN звіти про помилки вимкнені
NUXT_PUBLIC_TURNSTILE_SITE_KEY=      # опційно: публічний ключ Cloudflare Turnstile, без нього капча вимкнена
```

### Аналітика і звіти про помилки

Увесь трекінг описаний в одному файлі: `app/shared/lib/analytics/config.ts`. Там перелічені дозволені події, їхні властивості, властивості користувача, сторінки, секції та елементи, кліки на які відстежуються. Назва, якої немає в конфігурації, не пройде typecheck, а зайва властивість відкидається перед надсиланням.

- **Клік:** додайте назву елемента в `TRACKED_ELEMENTS` і поставте на кнопку чи посилання `v-bind="trackClick('hero_signup')"`. Один обробник на весь сайт надсилає подію сам. Посилання без позначки теж відстежуються, за адресою призначення.
- **Секція:** додайте назву в `TRACKED_SECTIONS` і поставте на кореневий елемент `v-bind="trackSection('hero')"`. Подія `section_view` надсилається один раз, коли секція зʼявляється на екрані, а кліки всередині отримують цю секцію автоматично.
- **Сторінки** (`page_view`) і **запити до Supabase** відстежуються автоматично: кожна помилка і кожен запис ідуть окремою подією зі статусом і текстом помилки, успішні читання рахуються й надсилаються одним підсумком на сторінку.
- **Джерело візиту** (UTM-мітки, рекламна платформа, домен, з якого прийшли, перша сторінка) додається до кожної події та зберігається з акаунтом під час реєстрації поштою.

Приватність: Amplitude працює без cookies і нічого не зберігає в браузері, тож анонімний відвідувач після перезавантаження сторінки рахується як новий. Назви подій календаря, текст нотаток, імена та email не надсилаються. Sentry отримує лише помилки, без запису сесій і трасування. У режимі `pnpm dev` події друкуються в консоль і нікуди не надсилаються; у демо, для ботів і на `localhost` трекінг вимкнений.

Власні візити команди не рахуються: ID акаунтів команди перелічені в `INTERNAL_ACCOUNT_IDS` у тому самому конфігу. Щойно такий акаунт входить, браузер перестає надсилати події та звіти про помилки і запамʼятовує це в `localStorage` (`planify:internal-browser`), тож лендинг і сторінка входу з цього браузера теж не рахуються, навіть після виходу. На новому пристрої кілька подій до першого входу ще потраплять у статистику.

Ключі додаються як секрети GitHub Actions з тими самими назвами; збірка сама дописує потрібні хости до `connect-src` у CSP.

Секрети для Supabase Edge Functions (`supabase secrets set ...`):

```env
SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=
APP_BASE_URL=            # origin production-застосунку, напр. https://planiifyy.netlify.app
APP_ALLOWED_ORIGINS=     # опційно: додаткові origin через кому (preview deploys, http://localhost:3000 на час локальної розробки)
OAUTH_STATE_SECRET=      # випадковий секрет для підпису OAuth state, напр. `openssl rand -hex 32`
```

`SUPABASE_SERVICE_ROLE_KEY` має використовуватися тільки на server-side у Supabase Edge Functions. Його не можна передавати в Nuxt client.

`APP_BASE_URL` і `APP_ALLOWED_ORIGINS` формують allow-list origin-ів: тільки вони можуть викликати Edge Functions з браузера (CORS) і бути ціллю редиректу після Google OAuth.

`http://localhost:3000` не входить в allow-list за замовчуванням. Щоб локальний застосунок міг викликати Edge Functions (підключення Google, синхронізація), додайте його на час роботи і приберіть після; функції читають новий секрет одразу, без redeploy:

```bash
supabase secrets set APP_ALLOWED_ORIGINS=http://localhost:3000
supabase secrets unset APP_ALLOWED_ORIGINS
```

## Скрипти

| Команда | Опис |
| --- | --- |
| `pnpm dev` | Запускає Nuxt development server. |
| `pnpm build` | Збирає production build. |
| `pnpm typecheck` | Запускає Nuxt TypeScript checks. |
| `pnpm prepare` | Генерує Nuxt project artifacts. |
| `pnpm kb` | База знань: `find`, `read`, `related`, `check`, `site`. |
| `pnpm db:push` | Застосовує нові міграції до живої бази й одразу оновлює `database.ts`. Після цього закомітьте файл. |
| `pnpm db:types` | Лише оновлює `database.ts` з живої бази. Перед кожним push файл звіряється з базою, і якщо він застарів, у терміналі буде попередження. |
| `pnpm feedback:read` | Записує нові відгуки в `docs/feedback-<дата>.md` (файл не потрапляє в git) і позначає їх прочитаними. Потрібні `SUPABASE_ACCESS_TOKEN` і `NUXT_PUBLIC_SUPABASE_URL` у shell або в `.env`. З `--peek` лише показує, не позначаючи. |
| `deno test --no-lock --node-modules-dir=none supabase/functions/_shared/` | Юніт-тести спільних модулів Edge Functions (підпис OAuth state, allow-list origin-ів, CORS). |

## Безпека

Що гарантує застосунок:

- **Google OAuth.** Параметр `state` підписаний HMAC-SHA256 (`OAUTH_STATE_SECRET`) і дійсний 10 хвилин. Callback (`google-oauth-callback`) нічого не записує в базу: він лише перевіряє підпис і повертає браузер на `/app/settings`. Підключення завершує `google-oauth-complete` з JWT користувача, і `user_id` у `state` має збігатися з користувачем сесії. Тому чужий consent-link не може прив'язати Google-акаунт жертви до акаунта атакуючого.
- **Ownership.** `google-list-calendars` і `google-sync-events` перевіряють, що `googleAccountId` належить користувачу (через RLS user-клієнт і повторно в `ensureFreshAccessToken`).
- **Токени не потрапляють у браузер.** `authenticated` має SELECT лише на не-секретні колонки `google_accounts` (міграція `supabase/migrations/20261013000000_google_accounts_token_column_grants.sql`); клієнт завжди запитує явний список колонок (`app/shared/constants/google-accounts.ts`).
- **Права на нові таблиці.** Нові таблиці та послідовності у схемі `public` не отримують жодних прав для `anon` і `authenticated` (міграція `supabase/migrations/20261217130000_no_default_client_privileges.sql`), тож кожна міграція з новою таблицею має сама видати потрібні права через `grant` і додати політики RLS. `service_role` права за замовчуванням зберігає.
- **Редиректи.** Усі origin-и для редиректу та CORS беруться з allow-list (`APP_BASE_URL`, `APP_ALLOWED_ORIGINS`); localhost дозволено лише тоді, коли його явно додано в `APP_ALLOWED_ORIGINS`. Wildcard CORS не використовується.
- **Помилки.** Edge Functions повертають лише короткі коди (`{ "error": "google_account_not_found" }`); деталі (відповіді Google, назви env) лишаються в логах функцій.
- **HTTP headers.** `public/_headers` додає на Netlify HSTS, `X-Frame-Options: SAMEORIGIN` разом із `frame-ancestors 'self'` (лендинг вбудовує `/demo` в iframe), `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy` і Content-Security-Policy зі `script-src 'self'` плюс хеш inline-скрипта, `form-action 'self'` та `connect-src`, обмеженим origin-ом Supabase-проєкту (підставляється під час збірки з `NUXT_PUBLIC_SUPABASE_URL`).
- **Рендеринг HTML.** `v-html` використовується лише через DOMPurify з allow-list тегів (`app/shared/lib/html/sanitize.ts`); дозволені лише посилання `http(s)`, `mailto` і `tel`, і кожне отримує `target="_blank"` та `rel="noopener noreferrer nofollow"`, зокрема в описах подій із Google.
- **Сесії.** Об'єкти сесії/користувача, заголовки та тіла запитів не логуються в консоль (у разі мережевої помилки логуються лише метод і шлях); reset-password редирект будується з `window.location.origin`, а сторінка `/reset-password` показує форму лише тоді, коли сесію створено recovery-посиланням не більше години тому (claim `amr` в access token). Параметр `redirectTo` після входу приймає лише шляхи цього ж сайту.

Чеклист деплою після змін у безпеці:

1. `supabase secrets set OAUTH_STATE_SECRET=$(openssl rand -hex 32) APP_BASE_URL=https://planiifyy.netlify.app`
2. `supabase functions deploy google-oauth-start google-oauth-callback google-oauth-complete google-list-calendars google-sync-events`
3. Виконати SQL з `supabase/migrations/20261013000000_google_accounts_token_column_grants.sql` (SQL Editor або `supabase db push`).
4. Supabase Auth → URL Configuration → Redirect URLs: додати `https://planiifyy.netlify.app/reset-password` і `http://localhost:3000/reset-password` (а також `/confirm` і `/app`, якщо їх ще немає).
5. Після деплою перевірити заголовки: `curl -sI https://planiifyy.netlify.app | grep -i -E 'strict-transport|content-security|x-frame'`.

## Приватність

Planify використовує дані Google Calendar тільки для відображення, синхронізації та керування календарними подіями авторизованого користувача. Застосунок зберігає лише дані, необхідні для роботи сервісу: metadata підключених акаунтів, календарі, синхронізовані події, нотатки та preferences користувача.

## Статус

Planify — активний productivity-застосунок, сфокусований на об'єднанні календарів, плануванні подій і контексті через нотатки.
