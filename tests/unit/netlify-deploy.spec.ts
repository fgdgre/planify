// @vitest-environment node
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { deploySite } from '../../scripts/netlify-deploy.mjs'

const GOOD_HEADERS = {
  'content-security-policy': "default-src 'self'; script-src 'self' 'sha256-abc='",
  'x-frame-options': 'SAMEORIGIN',
  'strict-transport-security': 'max-age=31536000',
}

type Fake = {
  context: string
  headers: Record<string, string>
  pageStatus: number
  states: string[]
  failUploads: number
  publishes: boolean
}

let server: Server
let base = ''
let calls: string[] = []
let uploads: Record<string, string> = {}
let created: { files: Record<string, string>; draft: boolean } | null = null
let published = 'old'
let fake: Fake

const site = (files: Record<string, string>) => {
  const dir = mkdtempSync(join(tmpdir(), 'deploy-'))
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true })
    writeFileSync(join(dir, path), content)
  }
  return dir
}

const run = (dir: string) => deploySite({ dir, siteId: 'site-1', token: 'secret-token', title: 'abc', api: `${base}/api/v1`, pause: 1, log: () => {} })

beforeEach(async () => {
  calls = []
  uploads = {}
  created = null
  published = 'old'
  fake = { context: 'deploy-preview', headers: GOOD_HEADERS, pageStatus: 200, states: ['uploaded', 'ready'], failUploads: 0, publishes: true }

  server = createServer(async (request, response) => {
    const chunks: Buffer[] = []
    for await (const chunk of request) chunks.push(chunk as Buffer)
    const body = Buffer.concat(chunks).toString()
    const { pathname } = new URL(request.url!, base)
    const send = (status: number, data: unknown, headers = {}) => response.writeHead(status, headers).end(typeof data === 'string' ? data : JSON.stringify(data))

    if (pathname.startsWith('/preview')) {
      calls.push('look at the preview')
      return send(fake.pageStatus, '<h1>Planify</h1>', fake.headers)
    }
    if (request.headers.authorization !== 'Bearer secret-token') return send(401, 'Access Denied')
    if (request.method === 'POST' && pathname.endsWith('/restore')) {
      calls.push('publish')
      if (fake.publishes) published = 'new'
      return send(201, { id: 'new' })
    }
    if (request.method === 'POST') {
      calls.push('create')
      created = JSON.parse(body)
      return send(200, { id: 'new', required: [...new Set(Object.values(created!.files))] })
    }
    if (request.method === 'PUT') {
      if (fake.failUploads-- > 0) return send(503, 'busy')
      calls.push('upload')
      uploads[decodeURIComponent(pathname.split('/files/')[1]!)] = body
      return send(200, {})
    }
    if (pathname.includes('/deploys/')) {
      const isUploaded = calls.includes('upload')
      const state = !isUploaded ? 'uploading' : fake.states.length > 1 ? fake.states.shift() : fake.states[0]
      return send(200, { id: 'new', context: fake.context, state, error_message: 'bad file', deploy_ssl_url: `${base}/preview` })
    }
    return send(200, { published_deploy: { id: published }, ssl_url: base })
  })
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})

afterEach(() => new Promise((done) => server.close(done)))

describe('netlify deploy', () => {
  it('uploads a hidden preview, looks at it and only then publishes', async () => {
    await run(site({ 'index.html': 'home', _headers: '/*', 'landing/poster@2x.webp': 'image' }))

    expect(created?.draft).toBe(true)
    expect(Object.keys(created!.files).sort()).toEqual(['/_headers', '/index.html', '/landing/poster@2x.webp'])
    expect(uploads).toEqual({ _headers: '/*', 'index.html': 'home', 'landing/poster@2x.webp': 'image' })
    expect(calls.at(-1)).toBe('publish')
    expect(calls.indexOf('look at the preview')).toBeGreaterThan(calls.lastIndexOf('upload'))
  })

  it('uploads files with the same content once', async () => {
    await run(site({ 'index.html': 'same', '200.html': 'same', _headers: '/*' }))

    expect(calls.filter((call) => call === 'upload')).toHaveLength(2)
  })

  it('stops before uploading when Netlify does not keep the deploy hidden', async () => {
    fake.context = 'production'

    await expect(run(site({ 'index.html': 'home', _headers: '/*' }))).rejects.toThrow('hidden')
    expect(calls).toEqual(['create'])
  })

  it.each([
    ['the content policy is missing', () => { fake.headers = { ...GOOD_HEADERS, 'content-security-policy': '' } }],
    ['the script hash is missing', () => { fake.headers = { ...GOOD_HEADERS, 'content-security-policy': "script-src 'self'" } }],
    ['framing is open', () => { fake.headers = { ...GOOD_HEADERS, 'x-frame-options': '' } }],
    ['the page does not open', () => { fake.pageStatus = 404 }],
    ['Netlify reports an error', () => { fake.states = ['error'] }],
  ])('does not publish when %s', async (_, spoil) => {
    spoil()

    await expect(run(site({ 'index.html': 'home', _headers: '/*' }))).rejects.toThrow()
    expect(calls).not.toContain('publish')
  })

  it('tries an upload again when Netlify is busy', async () => {
    fake.failUploads = 2
    await run(site({ 'index.html': 'home', _headers: '/*' }))

    expect(calls.at(-1)).toBe('publish')
  })

  it('fails when the site still shows the old version', async () => {
    fake.publishes = false

    await expect(run(site({ 'index.html': 'home', _headers: '/*' }))).rejects.toThrow('old version')
  })

  it.each([['index.html'], ['_headers']])('refuses a build without %s', async (missing) => {
    const files: Record<string, string> = { 'index.html': 'home', _headers: '/*' }
    delete files[missing]

    await expect(run(site(files))).rejects.toThrow(missing)
    expect(calls).toEqual([])
  })

  it('does not show the token when it is refused', async () => {
    const failure = await deploySite({ dir: site({ 'index.html': 'a', _headers: 'b' }), siteId: 's', token: 'wrong-token', title: 't', api: `${base}/api/v1`, pause: 1, log: () => {} }).catch((error: Error) => error)

    expect(String(failure)).toContain('401')
    expect(String(failure)).not.toContain('wrong-token')
  })
})
