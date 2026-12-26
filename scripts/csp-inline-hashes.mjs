// Fills the __NUXT_INLINE_SCRIPT_HASHES__ placeholder in the generated
// `_headers` file with CSP sha256 hashes of every inline <script> found in the
// prerendered HTML.
//
// Why: `nuxt generate` (ssr: false) writes one inline script per page that
// bootstraps `window.__NUXT__.config`. Its content includes the build id, so it
// changes on every build and cannot be hard-coded in public/_headers. Hashing it
// at build time keeps `script-src 'self' 'sha256-…'` strict without
// 'unsafe-inline'.
//
// Wired up from nuxt.config.ts (nitro `prerender:done` hook) and usable by hand:
//   node scripts/csp-inline-hashes.mjs .output/public
import { createHash } from 'node:crypto'
import { readFile, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

export const PLACEHOLDER = '__NUXT_INLINE_SCRIPT_HASHES__'
export const SUPABASE_PLACEHOLDER = '__SUPABASE_CONNECT_SRC__'
export const ANALYTICS_PLACEHOLDER = '__ANALYTICS_CONNECT_SRC__'
export const CAPTCHA_PLACEHOLDER = '__CAPTCHA_SRC__'

const CAPTCHA_ORIGIN = 'https://challenges.cloudflare.com'

const SUPABASE_FALLBACK_SOURCES = 'https://*.supabase.co wss://*.supabase.co'

export function supabaseConnectSources(supabaseUrl) {
  if (!supabaseUrl) return SUPABASE_FALLBACK_SOURCES

  try {
    const url = new URL(supabaseUrl)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return SUPABASE_FALLBACK_SOURCES

    const socketProtocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
    return `${url.protocol}//${url.host} ${socketProtocol}//${url.host}`
  } catch {
    return SUPABASE_FALLBACK_SOURCES
  }
}

const AMPLITUDE_ORIGINS = { EU: 'https://api.eu.amplitude.com', US: 'https://api2.amplitude.com' }

function externalOrigin(value) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' ? url.origin : null
  } catch {
    return null
  }
}

function sentryOrigin(dsn) {
  try {
    const url = new URL(dsn)
    return url.protocol === 'https:' && url.username ? `https://${url.host}` : null
  } catch {
    return null
  }
}

export function analyticsConnectSources({ amplitudeApiKey, amplitudeServerZone, amplitudeServerUrl, sentryDsn } = {}) {
  const sources = []

  if (amplitudeApiKey) {
    if (amplitudeServerUrl) sources.push(externalOrigin(amplitudeServerUrl))
    else sources.push(String(amplitudeServerZone).toUpperCase() === 'EU' ? AMPLITUDE_ORIGINS.EU : AMPLITUDE_ORIGINS.US)
  }
  if (sentryDsn) sources.push(sentryOrigin(sentryDsn))

  return sources.filter(Boolean).join(' ')
}

export function analyticsEnv(env = process.env) {
  return {
    amplitudeApiKey: env.NUXT_PUBLIC_AMPLITUDE_API_KEY,
    amplitudeServerZone: env.NUXT_PUBLIC_AMPLITUDE_SERVER_ZONE,
    amplitudeServerUrl: env.NUXT_PUBLIC_AMPLITUDE_SERVER_URL,
    sentryDsn: env.NUXT_PUBLIC_SENTRY_DSN,
  }
}

const INLINE_SCRIPT_RE = /<script(\s[^>]*)?>([\s\S]*?)<\/script>/gi

async function listHtmlFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true })
  const files = []

  for (const entry of entries) {
    const path = join(dir, entry.name)

    if (entry.isDirectory()) {
      files.push(...(await listHtmlFiles(path)))
    } else if (entry.name.endsWith('.html')) {
      files.push(path)
    }
  }

  return files
}

/** Returns the executable inline scripts of one HTML document. */
export function extractInlineScripts(html) {
  const scripts = []

  for (const match of html.matchAll(INLINE_SCRIPT_RE)) {
    const attrs = match[1] ?? ''
    const body = match[2]

    if (/\ssrc\s*=/.test(attrs)) continue
    // Data blocks (application/json, importmap excluded on purpose) never execute.
    if (/\stype\s*=\s*["']?(application\/(ld\+)?json|text\/template)/i.test(attrs)) continue
    if (!body.trim()) continue

    scripts.push(body)
  }

  return scripts
}

export function hashInlineScript(source) {
  return `'sha256-${createHash('sha256').update(source, 'utf8').digest('base64')}'`
}

export async function applyInlineScriptHashes(
  publicDir,
  { supabaseUrl = process.env.NUXT_PUBLIC_SUPABASE_URL, analytics = analyticsEnv(), captchaSiteKey = process.env.NUXT_PUBLIC_TURNSTILE_SITE_KEY } = {},
) {
  const headersPath = join(publicDir, '_headers')
  const headers = await readFile(headersPath, 'utf8')

  if (!headers.includes(PLACEHOLDER)) {
    throw new Error(`[csp] ${headersPath} has no ${PLACEHOLDER} placeholder`)
  }

  const hashes = new Set()

  for (const file of await listHtmlFiles(publicDir)) {
    const html = await readFile(file, 'utf8')
    for (const script of extractInlineScripts(html)) {
      hashes.add(hashInlineScript(script))
    }
  }

  const replacement = [...hashes].join(' ')
  const analyticsSources = analyticsConnectSources(analytics)
  const output = headers
    .replaceAll(PLACEHOLDER, replacement)
    .replaceAll(SUPABASE_PLACEHOLDER, supabaseConnectSources(supabaseUrl))
    .replaceAll(` ${ANALYTICS_PLACEHOLDER}`, analyticsSources ? ` ${analyticsSources}` : '')
    .replaceAll(` ${CAPTCHA_PLACEHOLDER}`, captchaSiteKey ? ` ${CAPTCHA_ORIGIN}` : '')
    .replace(/[ \t]+$/gm, '')
  await writeFile(headersPath, output)

  return [...hashes]
}

const isCli = process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href
if (isCli) {
  const publicDir = process.argv[2] ?? '.output/public'
  const hashes = await applyInlineScriptHashes(publicDir)
  console.log(`[csp] ${hashes.length} inline script hash(es) written to ${join(publicDir, '_headers')}`)
}
