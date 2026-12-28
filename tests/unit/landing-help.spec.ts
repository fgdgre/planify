import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { TRACKED_ELEMENTS, TRACKED_SECTIONS } from '@shared/lib/analytics/config'
import { formStubs } from './helpers/form-stubs'

const track = vi.hoisted(() => vi.fn())
vi.mock('@shared/lib/analytics', () => ({
  track,
  trackSection: (name: string) => ({ 'data-track-section': name }),
  trackClick: (name: string) => ({ 'data-track': name }),
}))

import LandingHelp from '@features/landing/components/LandingHelp.vue'

const fetchMock = vi.fn()
const answer = (status: number, body = '') => fetchMock.mockResolvedValue(new Response(body || null, { status }))

const SupaModal = { emits: ['close'], template: '<div data-testid="modal"><slot /><slot name="actions" /></div>' }
const show = () => mount(LandingHelp, { global: { stubs: { ...formStubs, SupaModal } }, attachTo: document.body })
type Page = ReturnType<typeof show>

const open = (page: Page) => page.get('[data-testid="help-idea"]').trigger('click')
const send = async (page: Page, text: string) => {
  await page.get('textarea').setValue(text)
  await page.get('[data-testid="idea-send"]').trigger('click')
  await flushPromises()
}

describe('the section that asks for ideas', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
    track.mockReset()
    fetchMock.mockReset()
    answer(201)
    vi.stubGlobal('fetch', fetchMock)
    vi.stubGlobal('useRuntimeConfig', () => ({ public: { supabaseUrl: 'https://project.supabase.co', supabaseAnonKey: 'public-key' } }))
  })

  it('links to the code and calls it public, not open source', () => {
    const page = show()

    expect(page.get('a').attributes()).toMatchObject({ href: 'https://github.com/fgdgre/planify', target: '_blank', rel: 'noopener', 'data-track': 'help_code' })
    expect(page.text()).toContain('built in public')
    expect(page.text()).not.toMatch(/open.source/i)
  })

  it('counts its clicks', () => {
    expect(TRACKED_SECTIONS).toContain('help')
    expect(TRACKED_ELEMENTS).toMatchObject({ help_idea: 'cta_click', help_code: 'link_click', idea_send: 'cta_click' })
  })

  it('sends only the text, as a visitor without an account', async () => {
    const page = show()
    expect(page.find('textarea').exists()).toBe(false)
    await open(page)
    await send(page, '  Show the weather  ')

    const [url, request] = fetchMock.mock.calls[0]!
    expect(url).toBe('https://project.supabase.co/rest/v1/visitor_ideas')
    expect(request.headers).toMatchObject({ apikey: 'public-key', Prefer: 'return=minimal' })
    expect(JSON.parse(request.body)).toEqual({ message: 'Show the weather' })
    expect(page.text()).toContain('Thank you')
    expect(track).toHaveBeenCalledWith('feedback_sent', { name: 'visitor_idea' })
  })

  it('asks for a few words before it sends anything', async () => {
    const page = show()
    await open(page)
    await send(page, '   ')

    expect(page.text()).toContain('Write a few words first.')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('does not send a text that is too long', async () => {
    const page = show()
    await open(page)
    await send(page, 'x'.repeat(2001))

    expect(page.text()).toContain('Keep it under 2,000 characters.')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('keeps the text when too many ideas came in or the connection failed', async () => {
    const page = show()
    await open(page)

    answer(400, '{"message":"visitor_ideas_limit"}')
    await send(page, 'Show the weather')
    expect(page.text()).toContain('Many ideas came in just now. Please try again in an hour.')

    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
    await send(page, 'Show the weather')
    expect(page.text()).toContain('Could not send your idea. Please try again.')
    expect(page.get('textarea').element.value).toBe('Show the weather')
    expect(track).not.toHaveBeenCalled()
  })
})
