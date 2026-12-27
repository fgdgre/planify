// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const read = (path: string) => readFileSync(path, 'utf8')
const compose = read('compose.yaml')
const dockerfile = read('Dockerfile')
const node = read('.nvmrc').trim()
const lock = read('pnpm-lock.yaml')

describe('the Docker setup', () => {
  it('uses the same versions as everything else', () => {
    expect(dockerfile).toContain(`ARG NODE_VERSION=${node}\n`)
    expect(read('.github/workflows/ci.yml')).not.toMatch(/node-version: /)
    expect(dockerfile).toContain(`playwright:v${/'@playwright\/test@([\d.]+)'/.exec(lock)![1]}-`)
  })

  it('cannot reach the live system', () => {
    const files = [compose, dockerfile, ...['gateway.conf', 'app.env', 'start-app.sh', 'functions/index.ts', 'db/migrate.sh', 'db/seed.sql'].map((file) => read(`docker/${file}`))]

    expect(files.filter((text) => /supabase\.co|netlify\.app/.test(text))).toEqual([])
    expect(read('docker/start-app.sh')).toContain('--dotenv docker/app.env')
    expect(compose).not.toContain('env_file')
  })

  it('sets the local address before the first migration', () => {
    const script = read('docker/db/migrate.sh')

    expect(script.indexOf("'http://gateway:8000', 'project_url'")).toBeGreaterThan(0)
    expect(script.indexOf("'http://gateway:8000', 'project_url'")).toBeLessThan(script.indexOf('for file in /migrations'))
  })

  it('opens its doors only on this computer', () => {
    const ports = [...compose.matchAll(/^ {6}- (\S+:\d+)$/gm)].map(([, port]) => port!)

    expect(ports.length).toBeGreaterThan(3)
    expect(ports.filter((port) => !port.startsWith('127.0.0.1:'))).toEqual([])
  })
})
