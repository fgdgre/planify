import { effectScope, nextTick, onScopeDispose, ref, watch } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

let guard: ((to: unknown) => unknown) | null = null
const router = { beforeEach: (added: typeof guard) => { guard = added; return () => { guard = null } } }
for (const [name, value] of Object.entries({ onScopeDispose, ref, watch, useRouter: () => router })) vi.stubGlobal(name, value)

const { useDiscardQuestion, useUnsavedGuard, withoutAsking } = await import('@shared/lib/unsaved')
const { useEscape } = await import('@shared/lib/escape')

const press = (key = 'Escape') => window.dispatchEvent(new KeyboardEvent('keydown', { key }))

describe('leaving a filled form', () => {
  let dirty = true
  const onDiscard = vi.fn()
  const { answer, isAsking } = useDiscardQuestion()
  const start = () => effectScope().run(() => useUnsavedGuard({ isDirty: () => dirty, staysOpen: (to) => to.path === '/same', onDiscard }))!

  beforeEach(() => {
    dirty = true
    onDiscard.mockClear()
    answer(false)
  })

  it('asks, and stays when the person wants to keep editing', async () => {
    const leaving = start().mayLeave()
    expect(isAsking.value).toBe(true)
    answer(false)
    expect(await leaving).toBe(false)
    expect(onDiscard).not.toHaveBeenCalled()
  })

  it('leaves after Discard, and at once when nothing is filled', async () => {
    const { mayLeave } = start()
    const leaving = mayLeave()
    answer(true)
    expect(await leaving).toBe(true)
    expect(onDiscard).toHaveBeenCalledOnce()

    dirty = false
    expect(await mayLeave()).toBe(true)
    expect(isAsking.value).toBe(false)
  })

  it('also asks before another page, but not when the form stays open or the app moves on after saving', async () => {
    start()
    const leaving = guard!({ path: '/other' })
    expect(isAsking.value).toBe(true)
    answer(false)
    expect(await leaving).toBe(false)

    expect(guard!({ path: '/same' })).toBe(true)
    await withoutAsking(async () => expect(guard!({ path: '/other' })).toBe(true))
    expect(isAsking.value).toBe(false)
  })
})

describe('Esc', () => {
  it('closes only what is on top, and leaves an open menu alone', async () => {
    const [panel, dialog] = [vi.fn(), vi.fn()]
    const isDialogOpen = ref(true)
    const scope = effectScope()
    scope.run(() => {
      useEscape(() => true, panel)
      useEscape(() => isDialogOpen.value, dialog)
    })

    press()
    expect([panel.mock.calls.length, dialog.mock.calls.length]).toEqual([0, 1])

    isDialogOpen.value = false
    await nextTick()
    press('a')
    press()
    expect([panel.mock.calls.length, dialog.mock.calls.length]).toEqual([1, 1])

    document.body.innerHTML = '<div data-reka-popper-content-wrapper></div>'
    press()
    document.body.innerHTML = ''
    scope.stop()
    press()
    expect(panel).toHaveBeenCalledOnce()
  })
})
