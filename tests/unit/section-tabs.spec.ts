import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { currentSectionIndex } from '@widgets/settings/helpers/current-section'
import { useSectionTabs } from '@widgets/settings/composables/use-section-tabs'
import SupaSectionTabs from '@shared/ui/section-tabs/SupaSectionTabs.vue'

describe('currentSectionIndex', () => {
  const page = { tops: [0, 400, 800, 1200, 1400, 1600], clientHeight: 800, scrollHeight: 2000 }
  const at = (scrollTop: number) => currentSectionIndex({ ...page, scrollTop })

  it('starts with the first section and ends with the last', () => {
    expect(at(0)).toBe(0)
    expect(at(1200)).toBe(5)
  })

  it('follows the section at the top of a long page', () => {
    const long = { tops: [0, 1000, 2000], clientHeight: 800, scrollHeight: 6000 }

    expect(currentSectionIndex({ ...long, scrollTop: 900 })).toBe(0)
    expect(currentSectionIndex({ ...long, scrollTop: 1000 })).toBe(1)
    expect(currentSectionIndex({ ...long, scrollTop: 2100 })).toBe(2)
  })

  it('gives every section its turn, even the short ones at the end', () => {
    const seen = new Set(Array.from({ length: 1201 }, (_, scrollTop) => at(scrollTop)))

    expect([...seen]).toEqual([0, 1, 2, 3, 4, 5])
  })

  it('stays on the first section when nothing can scroll', () => {
    expect(currentSectionIndex({ tops: [0, 100], scrollTop: 0, clientHeight: 900, scrollHeight: 900 })).toBe(0)
  })

  it('answers with the first section when there are none', () => {
    expect(currentSectionIndex({ tops: [], scrollTop: 50, clientHeight: 100, scrollHeight: 300 })).toBe(0)
  })
})

describe('useSectionTabs', () => {
  const TOPS: Record<string, number> = { one: 0, two: 1000, three: 2000 }
  let tabs: ReturnType<typeof useSectionTabs>
  let wrapper: ReturnType<typeof mount>

  const container = () => wrapper.element as HTMLElement

  const scrollTo = async (scrollTop: number) => {
    container().scrollTop = scrollTop
    container().dispatchEvent(new Event('scroll'))
    await nextTick()
  }

  beforeEach(() => {
    vi.useFakeTimers()
    wrapper = mount(
      defineComponent({
        setup() {
          const root = ref<HTMLElement | null>(null)
          tabs = useSectionTabs(root, Object.keys(TOPS))
          return () => h('div', { ref: root }, Object.keys(TOPS).map((id) => h('section', { id })))
        },
      }),
      { attachTo: document.body },
    )

    Object.defineProperty(container(), 'clientHeight', { value: 500 })
    Object.defineProperty(container(), 'scrollHeight', { value: 5000 })
    container().getBoundingClientRect = () => ({ top: 60 }) as DOMRect
    for (const [id, top] of Object.entries(TOPS)) {
      const section = document.getElementById(id)!
      section.getBoundingClientRect = () => ({ top: 60 + top - container().scrollTop }) as DOMRect
      section.scrollIntoView = vi.fn()
    }
  })

  afterEach(() => {
    wrapper.unmount()
    vi.useRealTimers()
  })

  it('starts on the first section and follows the scroll', async () => {
    expect(tabs.activeSection.value).toBe('one')

    await scrollTo(1000)
    expect(tabs.activeSection.value).toBe('two')

    await scrollTo(0)
    expect(tabs.activeSection.value).toBe('one')
  })

  it('scrolls to a picked section and marks it at once', () => {
    tabs.goToSection('three')

    expect(tabs.activeSection.value).toBe('three')
    expect(document.getElementById('three')!.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' })
  })

  it('keeps the picked tab while the page is moving there, then follows the scroll again', async () => {
    tabs.goToSection('three')

    await scrollTo(200)
    await scrollTo(1100)
    expect(tabs.activeSection.value).toBe('three')

    vi.advanceTimersByTime(200)
    await scrollTo(1100)
    expect(tabs.activeSection.value).toBe('two')
  })

  it('ignores a section that is not on the page', () => {
    tabs.goToSection('missing')

    expect(tabs.activeSection.value).toBe('one')
  })
})

describe('SupaSectionTabs', () => {
  const options = [
    { value: 'one', label: 'One' },
    { value: 'two', label: 'Two' },
  ]
  const mountTabs = () => mount(SupaSectionTabs, { props: { options, active: 'two', label: 'Settings sections', testIdPrefix: 'tab' } })

  it('lists every tab and marks the active one', () => {
    const tabs = mountTabs()

    expect(tabs.attributes('aria-label')).toBe('Settings sections')
    expect(tabs.findAll('button').map((tab) => tab.text())).toEqual(['One', 'Two'])
    expect(tabs.findAll('button').map((tab) => tab.attributes('aria-current'))).toEqual([undefined, 'true'])
  })

  it('tells which tab was picked', async () => {
    const tabs = mountTabs()
    await tabs.find('[data-testid="tab-one"]').trigger('click')

    expect(tabs.emitted('select')).toEqual([['one']])
  })
})
