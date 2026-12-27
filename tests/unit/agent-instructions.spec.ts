import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const MOST_CHARACTERS = 1500

describe('what every agent reads at the start', () => {
  const text = readFileSync('AGENTS.md', 'utf8')

  it('stays short, because it is paid for in every session', () => {
    expect(text.length).toBeLessThanOrEqual(MOST_CHARACTERS)
  })

  it('has one source for all tools', () => {
    expect(readFileSync('CLAUDE.md', 'utf8').trim()).toBe('@AGENTS.md')
  })

  it('calls the knowledge base in a way that needs no installed packages', () => {
    expect(text).toContain('node knowledge/kb.mjs find')
    expect(text).not.toContain('pnpm kb')
    expect(readFileSync('knowledge/kb.mjs', 'utf8')).not.toMatch(/from '(?!node:|\.\/)/)
  })
})
