import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { computed, defineComponent, h, nextTick, shallowRef } from 'vue'
import SupaButton from '@shared/ui/button/SupaButton.vue'
import SupaCalendar from '@shared/ui/calendar/SupaCalendar.vue'
import SupaChoices from '@shared/ui/segmented/SupaChoices.vue'
import SupaDatePicker from '@shared/ui/date-picker/SupaDatePicker.vue'
import SupaDatePickerRange from '@shared/ui/date-picker-range/SupaDatePickerRange.vue'

const APP = resolve(__dirname, '../../app')

const templates = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return templates(path)
    return name.endsWith('.vue') ? [path] : []
  })

describe('fields for dates, times and lists', () => {
  it('come from shared/ui, never from the browser', () => {
    const own = templates(APP)
      .filter((path) => !relative(APP, path).startsWith('shared/ui/'))
      .filter((path) => /<select\b|<input\b[^>]*\btype="(date|time|datetime-local|month|week|number)"/.test(readFileSync(path, 'utf8')))
      .map((path) => relative(APP, path))
    expect(own).toEqual([])
  })
})

const day = (date: number) => new Date(2027, 0, date)
const cell = (date: number) => document.querySelector<HTMLElement>(`[data-value="2027-01-${String(date).padStart(2, '0')}"]:not([data-outside-view])`)!
const pick = async (date: number) => {
  await vi.waitFor(() => expect(cell(date)).not.toBeNull())
  cell(date).click()
  await nextTick()
  await nextTick()
}

describe('the date pickers', () => {
  beforeEach(() => {
    vi.stubGlobal('computed', computed)
    vi.stubGlobal('shallowRef', shallowRef)
    vi.stubGlobal('ref', shallowRef)
  })
  enableAutoUnmount(afterEach)

  const global = { components: { SupaButton, SupaCalendar }, stubs: { SupaIcon: true } }

  const showRange = (start?: Date, end?: Date) => {
    const picker = mount(SupaDatePickerRange, {
      attachTo: document.body,
      props: { modelValue: { start, end }, label: 'Date', testId: 'days', 'onUpdate:modelValue': (value: unknown) => picker.setProps({ modelValue: value as { start?: Date; end?: Date } }) },
      global,
    })
    return picker
  }

  it('say one day once and several days as a period', () => {
    expect(showRange(day(6), day(6)).get('[data-testid="days"]').text()).toBe('Wed 6 Jan 2027')
    expect(showRange(day(6), day(8)).get('[data-testid="days"]').text()).toBe('Wed 6 Jan 2027 – Fri 8 Jan 2027')
    expect(showRange().get('[data-testid="days"]').text()).toBe('Choose a date')
  })

  it('take one click for one day, and a second click for a later or earlier end', async () => {
    const picker = showRange(day(6), day(6))
    await picker.get('[data-testid="days"]').trigger('click')
    await nextTick()

    await pick(12)
    expect(picker.props('modelValue')).toEqual({ start: day(12), end: day(12) })
    await pick(14)
    expect(picker.props('modelValue')).toEqual({ start: day(12), end: day(14) })
    await vi.waitFor(() => expect(cell(12)).toBeNull())
  })

  it('choose a single day within its limits and close', async () => {
    const picker = mount(SupaDatePicker, {
      attachTo: document.body,
      props: { modelValue: day(6), min: day(4), max: day(20), label: 'Last day', testId: 'last', 'onUpdate:modelValue': (value: unknown) => picker.setProps({ modelValue: value as Date }) },
      global,
    })
    expect(picker.get('label').attributes('for')).toBe(picker.get('[data-testid="last"]').attributes('id'))
    await picker.get('[data-testid="last"]').trigger('click')
    await nextTick()

    await pick(25)
    expect(picker.props('modelValue')).toEqual(day(6))
    await pick(15)
    expect(picker.props('modelValue')).toEqual(day(15))
    expect(picker.get('[data-testid="last"]').text()).toBe('Fri 15 Jan 2027')
    await vi.waitFor(() => expect(cell(15)).toBeNull())
  })
})

describe('the choices', () => {
  it('can hold several values at once', async () => {
    const options = [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }]
    const Host = defineComponent({
      data: () => ({ value: ['a'] as string[] }),
      render() {
        return h(SupaChoices, { modelValue: this.value, options, label: 'Letters', testIdPrefix: 'letter', 'onUpdate:modelValue': (value: unknown) => (this.value = value as string[]) })
      },
    })
    const host = mount(Host, { global: { stubs: { SupaIcon: true } } })
    await host.get('[data-testid="letter-b"]').trigger('click')
    expect(host.vm.value).toEqual(['a', 'b'])
    await host.get('[data-testid="letter-a"]').trigger('click')
    expect(host.vm.value).toEqual(['b'])
    expect(host.get('[data-testid="letter-b"]').attributes('aria-pressed')).toBe('true')
  })
})
