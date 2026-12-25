// @vitest-environment node
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const DIRECTORY = '.github/workflows'
const workflows = readdirSync(DIRECTORY).map((file) => readFileSync(join(DIRECTORY, file), 'utf8'))
const jobs = workflows.flatMap((text) => text.slice(text.indexOf('\njobs:')).split(/\n(?= {2}[\w-]+:\n)/).slice(1))
const secretsIn = (text: string) => [...text.matchAll(/secrets\.(\w+)/g)].map(([, name]) => name!)
const isPublic = (name: string) => name.startsWith('NUXT_PUBLIC_')

describe('secrets in the pipeline', () => {
  it('never uses the Supabase account token', () => {
    expect(workflows.flatMap(secretsIn).filter((name) => name.includes('SUPABASE') && !isPublic(name))).toEqual([])
  })

  it('gives real secrets only to a job of the production environment that installs no packages', () => {
    const jobsWithSecrets = jobs.filter((job) => secretsIn(job).some((name) => !isPublic(name)))

    expect(jobsWithSecrets).toHaveLength(1)
    expect(jobsWithSecrets[0]).toContain('name: production')
    expect(jobsWithSecrets[0]).toContain("if: github.ref == 'refs/heads/main' && github.event_name == 'push'")
    expect(jobsWithSecrets[0]).not.toMatch(/\b(pnpm|npm|npx|yarn|dlx)\b/)
  })

  it('does not let packages run their own install scripts', () => {
    const installs = workflows.flatMap((text) => text.match(/pnpm install.*/g) ?? [])

    expect(installs.length).toBeGreaterThan(0)
    expect(installs.filter((line) => !line.includes('--ignore-scripts'))).toEqual([])
  })

  it('uses actions by their exact commit', () => {
    const actions = workflows.flatMap((text) => [...text.matchAll(/uses: (\S+)/g)].map(([, name]) => name!))

    expect(actions.filter((name) => !/@[0-9a-f]{40}$/.test(name))).toEqual([])
  })

  it('never runs outside code with the rights of the repository', () => {
    expect(workflows.filter((text) => /pull_request_target|workflow_run/.test(text))).toEqual([])
  })
})
