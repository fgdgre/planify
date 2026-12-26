// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { readFiles, readTexts } from '../../knowledge/kb.mjs'
import { createSearch } from '../../knowledge/tools/search.mjs'
import { findProblems, stateOf } from '../../knowledge/tools/texts.mjs'

const texts = readTexts()
const files = readFiles()
const questions = JSON.parse(readFileSync('knowledge/questions.json', 'utf8')) as [string, string[]][]
const search = createSearch(texts) as (query: string) => { id: string; isClear: boolean; text: string }[]

describe('knowledge', () => {
  it('has only complete texts whose code and relations exist', () => {
    expect(findProblems(texts, files)).toEqual([])
  })

  it('reports texts whose code changed after they were confirmed', () => {
    const outdated = texts.filter((text: never) => stateOf(text, files) === 'needs_check').map(({ id }: { id: string }) => id)
    if (outdated.length) console.warn(`Knowledge to check: ${outdated.join(', ')}. See: pnpm kb check`)

    expect(Array.isArray(outdated)).toBe(true)
  })

  it('asks questions only about texts that exist', () => {
    const ids = new Set(texts.map(({ id }: { id: string }) => id))
    expect(questions.flatMap(([, wanted]) => wanted).filter((id) => !ids.has(id))).toEqual([])
  })

  it('finds the right text for most questions and stays short', () => {
    const answered = questions.filter(([, wanted]) => wanted.length)
    const found = answered.filter(([question, wanted]) => search(question).some(({ id }) => wanted.includes(id)))
    const longest = Math.max(...questions.map(([question]) => search(question).filter(({ isClear }) => isClear).reduce((sum, { text }) => sum + text.length, 0)))

    const sureAndWrong = answered.filter(([question, wanted]) => {
      const clear = search(question).filter(({ isClear }) => isClear)
      return clear.length > 0 && !clear.some(({ id }) => wanted.includes(id))
    })

    expect(found.length / answered.length).toBeGreaterThanOrEqual(0.85)
    expect(sureAndWrong.length / answered.length).toBeLessThanOrEqual(0.05)
    expect(longest / 4).toBeLessThan(1000)
  })
})
