<div align="center">

<img src="public/logo-512.png" alt="Planify logo" width="84">

# Planify

**Your whole day, from every Google account.**

A calm web calendar for people with several Google accounts. It shows all of them on one grid, keeps private notes inside your meetings, and tells you what changed.

[**Open Planify**](https://planiifyy.netlify.app) · [**Try the demo, no account needed**](https://planiifyy.netlify.app/demo/) · [**Read the knowledge base**](knowledge/README.md)

[![CI](https://github.com/fgdgre/planify/actions/workflows/ci.yml/badge.svg)](https://github.com/fgdgre/planify/actions/workflows/ci.yml)
[![Docker](https://github.com/fgdgre/planify/actions/workflows/docker.yml/badge.svg)](https://github.com/fgdgre/planify/actions/workflows/docker.yml)

</div>

![The home page of Planify: the next meeting with a countdown, today with an overlap marked, and what changed](.github/images/home.webp)

## What it does

- **One calendar for up to three Google accounts.** Each account has its own color, and overlaps between accounts are marked.
- **Private notes inside meetings.** Notes stay in Planify. Other guests never see them.
- **Everything with one person.** Filter events and notes by person, account, your answer and more, over all stored days.
- **Templates and priorities.** Prepare the events you create again and again, also with a note and repeat days. Mark what matters, for one event or a whole account.
- **A home page that says what is next.** The next meeting with a countdown, your day, and free time.
- **News about changes.** New, moved and cancelled meetings of all accounts in one list.
- **Reminders in Telegram and in the browser.** Up to three times before an event, with the link.
- **A connection for AI assistants.** Claude, or another assistant that supports MCP, can answer questions about your events and notes. It only reads until you allow more, and you can restore what it changed.

Planify never changes, moves or deletes anything in Google Calendar. It is free today.

<table>
<tr>
<td width="72%"><img src=".github/images/calendar.webp" alt="The calendar with events of three accounts in different colors"></td>
<td><img src=".github/images/phone.webp" alt="Planify on a phone"></td>
</tr>
</table>

## The knowledge base

The code shows how Planify works. The [knowledge base](knowledge/README.md) explains **why** it works that way: decisions, rules, and what protects the data. It is written for new developers, for people who don't code, and for AI agents.

![The map of the knowledge base: texts in groups, connected with lines](.github/images/knowledge.webp)

| Start here | |
|---|---|
| [What Planify is](knowledge/product/planify.md) | What it does, and what it does not do |
| [How the parts work together](knowledge/areas/platform/overview.md) | The site, the database and the functions |
| [How the code is organised](knowledge/areas/platform/layers.md) | Layers, and which one may use which |
| [Planify never changes Google events](knowledge/areas/calendar/no-google-writes.md) | The most important rule |
| [Who can read which row](knowledge/areas/platform/row-rules.md) | How data stays private |
| [What we decided against](knowledge/areas/tech/rejected.md) | Ideas we tried or refused, with the reason |

Ask it from the terminal. No packages have to be installed:

```bash
node knowledge/kb.mjs find "why does an assistant never change google events"
```

Or build the map above as a page you can click through:

```bash
node knowledge/kb.mjs site
```

Each text names the code it is about. When that code changes, the text asks to be checked. We also measured it: AI agents with the knowledge base gave better answers and used [fewer tokens](knowledge/README.md#what-it-costs-agents) than without it.

## How it is built

```mermaid
flowchart LR
  person([You]) --> site[Site and app<br/>Nuxt, Vue, on Netlify]
  site -->|only your rows| db[(Postgres<br/>Supabase)]
  site --> fn[Server functions<br/>Deno]
  google[Google Calendar] -->|read only| fn
  fn --> db
  db -->|jobs| fn
  fn --> telegram[Telegram]
  fn --> push[Your browser]
  assistant[AI assistant] -->|MCP| fn
```

| Part | Technology |
|---|---|
| App | Nuxt 4, Vue 3, TypeScript, Pinia, Tailwind CSS 4, Reka UI |
| Calendar and notes | Schedule-X, Temporal, Tiptap |
| Data | Supabase: Postgres with row rules, sign-in, live notifications |
| Server functions | Deno: Google, Telegram, Web Push, MCP |
| Tests | Vitest, Playwright, Deno. More than 1,300 tests run before every merge |
| Publishing | GitHub Actions and Netlify |

The code follows [Feature-Sliced Design](knowledge/areas/platform/layers.md), and a test checks its rules. [What we build with](knowledge/areas/tech/map.md) says what each library is for.

## Start it on your computer

You need Docker and Git, and no keys:

```bash
git clone https://github.com/fgdgre/planify.git
cd planify
docker compose up
```

Open `http://localhost:3000` and sign in as `demo@planify.local` with `planify-demo-1`. You get the app, a database of its own and example data. Nothing touches the live system.

| | |
|---|---|
| Another port | `PLANIFY_PORT=3010 docker compose up` |
| All tests | `docker compose run --rm tests` |
| The site as visitors get it | `docker compose up site`, then `http://localhost:4173` |
| Start again with an empty database | `docker compose down --volumes` |

More about it: [Starting the project with Docker](knowledge/areas/tech/docker.md).

<details>
<summary><b>Without Docker</b></summary>

You need Node (the version is in `.nvmrc`), pnpm and a Supabase project of your own.

```bash
pnpm install
pnpm dev
```

Settings for the app, in `.env`:

| Name | |
|---|---|
| `NUXT_PUBLIC_SUPABASE_URL` | Address of your Supabase project |
| `NUXT_PUBLIC_SUPABASE_ANON_KEY` | Its public key |
| `NUXT_PUBLIC_TURNSTILE_SITE_KEY` | Optional: the captcha |
| `NUXT_PUBLIC_AMPLITUDE_API_KEY`, `NUXT_PUBLIC_SENTRY_DSN` | Optional: usage and errors, off when empty |

Settings for the server functions, with `supabase secrets set`:

| Name | |
|---|---|
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` | A Google project of your own |
| `OAUTH_STATE_SECRET` | A random value, for example from `openssl rand -hex 32` |
| `APP_BASE_URL` | Address of the app |
| `APP_ALLOWED_ORIGINS` | Optional: more addresses that may call the functions |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET` | Optional: a Telegram bot of your own |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Optional: notifications in the browser. `pnpm push:keys` makes and saves them |

`SUPABASE_SERVICE_ROLE_KEY` belongs only to the server functions. Never put it into the app.

</details>

<details>
<summary><b>Useful commands</b></summary>

| Command | |
|---|---|
| `pnpm dev` | The app while you work on it |
| `pnpm test` | Unit tests |
| `pnpm test:e2e:prod` | Browser tests on the finished site |
| `pnpm typecheck` | Checks the types |
| `pnpm kb check` | Mistakes in the knowledge base, and texts to check again |
| `pnpm db:push` | Applies new migrations to the live database and updates the types. Read [Changing the database](knowledge/areas/platform/database-changes.md) first |

</details>

## Privacy and security

- Google passwords never reach Planify. People sign in on Google's own page.
- Rules in the database let every person reach only their own rows.
- The keys Google gives us stay on the server.
- No ads, no tracking cookies. Removing a Google account deletes its events and keys.

Details: [Keys to Google accounts](knowledge/areas/accounts/google-tokens.md), [Text from strangers](knowledge/areas/platform/text-safety.md), and the [privacy policy](https://planiifyy.netlify.app/privacy-policy/).

## Who makes it

Planify is a joint diploma project by [fgdgre](https://github.com/fgdgre) and [ann-karpenko-fitm23](https://github.com/ann-karpenko-fitm23). What comes next is in the [issues](https://github.com/fgdgre/planify/issues).
