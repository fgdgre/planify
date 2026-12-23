import { beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, nextTick, ref, watch } from 'vue'

vi.stubGlobal('computed', computed)
vi.stubGlobal('watch', watch)

const { noteTitleFor, useSuggestedNoteTitle } = await import('../../app/widgets/calendar/composables/note-title')

const form = (overrides = {}) =>
  ref({
    title: 'Sprint planning',
    date: { start: new Date(2026, 11, 23, 15, 30) as Date | undefined },
    showNoteForm: true,
    noteId: '',
    noteTitle: '',
    ...overrides,
  })

describe('noteTitleFor', () => {
  it('names the event and its day, without the time', () => {
    expect(noteTitleFor('  Sprint planning ', new Date(2026, 11, 23, 15, 30))).toBe('Notes for Sprint planning (Dec 23, 2026)')
  })

  it('works without a date and stays empty without a name', () => {
    expect(noteTitleFor('Sprint planning', undefined)).toBe('Notes for Sprint planning')
    expect(noteTitleFor('  ', new Date(2026, 11, 23))).toBe('')
  })
})

describe('useSuggestedNoteTitle', () => {
  let data: ReturnType<typeof form>

  beforeEach(() => {
    data = form()
    data.value.noteTitle = useSuggestedNoteTitle(data).value
  })

  it('follows the event name and day while the title is untouched', async () => {
    data.value.title = 'Retro'
    data.value.date.start = new Date(2026, 11, 24)
    await nextTick()

    expect(data.value.noteTitle).toBe('Notes for Retro (Dec 24, 2026)')
  })

  it('fills in once a new event gets its name', async () => {
    data = form({ title: '' })
    data.value.noteTitle = useSuggestedNoteTitle(data).value
    expect(data.value.noteTitle).toBe('')

    data.value.title = 'Retro'
    await nextTick()
    expect(data.value.noteTitle).toBe('Notes for Retro (Dec 23, 2026)')
  })

  it('leaves a title the person wrote, a saved note and a closed panel alone', async () => {
    const written = form({ noteTitle: 'My own title' })
    const stored = form({ noteId: 'n1', noteTitle: noteTitleFor('Sprint planning', new Date(2026, 11, 23)) })
    const closed = form({ showNoteForm: false })

    for (const item of [written, stored, closed]) {
      useSuggestedNoteTitle(item)
      item.value.title = 'Retro'
    }
    await nextTick()

    expect(written.value.noteTitle).toBe('My own title')
    expect(stored.value.noteTitle).toBe('Notes for Sprint planning (Dec 23, 2026)')
    expect(closed.value.noteTitle).toBe('')
  })
})
