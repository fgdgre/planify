import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const API = 'https://api.netlify.com/api/v1'
const HIDDEN_CONTEXT = 'deploy-preview'
const PARALLEL_UPLOADS = 8
const ATTEMPTS = 5
const MAX_CHECKS = 60

const sleep = (ms) => new Promise((done) => setTimeout(done, ms))

const readSite = (dir) => {
  const files = new Map()
  for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue
    const path = join(entry.parentPath, entry.name)
    files.set(relative(dir, path).split(sep).join('/'), readFileSync(path))
  }

  for (const needed of ['index.html', '_headers']) {
    if (!files.has(needed)) throw new Error(`The build has no ${needed}.`)
  }
  return files
}

const findHeaderProblem = ({ status, headers }) => {
  if (status !== 200) return `the page answers ${status}`
  if (!/script-src [^;]*'sha256-/.test(headers.get('content-security-policy') ?? '')) return 'the content security policy is missing or has no script hash'
  if (!headers.get('x-frame-options')) return 'X-Frame-Options is missing'
  if (!headers.get('strict-transport-security')) return 'Strict-Transport-Security is missing'
  return null
}

export async function deploySite({ dir, siteId, token, title, api = API, pause = 2000, log = console.log }) {
  const call = async (method, path, body, type = 'application/json') => {
    for (let attempt = 1; ; attempt++) {
      const response = await fetch(`${api}${path}`, { method, body, headers: { Authorization: `Bearer ${token}`, 'Content-Type': type } }).catch((error) => error)
      if (response.ok) return response.json()

      const canRetry = method !== 'POST' && (response instanceof Error || response.status === 429 || response.status >= 500)
      if (!canRetry || attempt === ATTEMPTS) throw new Error(`Netlify answered ${response.status ?? response.message} to ${method} ${path}.`)
      await sleep(pause * attempt)
    }
  }

  const waitFor = async (read, isDone, problem) => {
    for (let check = 0; check < MAX_CHECKS; check++) {
      const value = await read()
      if (isDone(value)) return value
      await sleep(pause)
      if (check === MAX_CHECKS - 1) throw new Error(problem)
    }
  }

  const files = readSite(dir)
  const hashes = new Map([...files].map(([path, content]) => [path, createHash('sha1').update(content).digest('hex')]))
  const pathOf = new Map([...hashes].map(([path, hash]) => [hash, path]))

  const deploy = await call(
    'POST',
    `/sites/${siteId}/deploys?${new URLSearchParams({ title })}`,
    JSON.stringify({ draft: true, files: Object.fromEntries([...hashes].map(([path, hash]) => [`/${path}`, hash])) }),
  )
  const { context } = await call('GET', `/deploys/${deploy.id}`)
  if (context !== HIDDEN_CONTEXT) throw new Error(`Netlify did not keep the new deploy hidden (context: ${context}), so nothing was uploaded.`)

  const waiting = [...deploy.required]
  log(`Hidden deploy ${deploy.id}: ${waiting.length} of ${files.size} files to upload.`)
  const uploadNext = async () => {
    for (let hash = waiting.shift(); hash; hash = waiting.shift()) {
      const path = pathOf.get(hash)
      await call('PUT', `/deploys/${deploy.id}/files/${path.split('/').map(encodeURIComponent).join('/')}`, files.get(path), 'application/octet-stream')
    }
  }
  await Promise.all(Array.from({ length: PARALLEL_UPLOADS }, uploadNext))

  const ready = await waitFor(
    () => call('GET', `/deploys/${deploy.id}`),
    ({ state, error_message: message }) => {
      if (state === 'error') throw new Error(`Netlify could not process the deploy: ${message}`)
      return state === 'ready'
    },
    'Netlify did not finish the deploy in time.',
  )

  const problem = findHeaderProblem(await fetch(ready.deploy_ssl_url))
  if (problem) throw new Error(`The hidden deploy was not published: ${problem}.`)

  await call('POST', `/sites/${siteId}/deploys/${deploy.id}/restore`)
  await waitFor(
    () => call('GET', `/sites/${siteId}`),
    (site) => site.published_deploy?.id === deploy.id,
    'The site still shows the old version.',
  )
  log(`Published ${deploy.id}.`)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { NETLIFY_AUTH_TOKEN: token, NETLIFY_SITE_ID: siteId, DEPLOY_TITLE: title = 'Manual deploy' } = process.env
  if (!token || !siteId) throw new Error('Set NETLIFY_AUTH_TOKEN and NETLIFY_SITE_ID.')

  await deploySite({ dir: resolve(process.argv[2] ?? '.output/public'), siteId, token, title })
}
