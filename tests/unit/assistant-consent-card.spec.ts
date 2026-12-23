import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { mount } from '@vue/test-utils'
import { formStubs } from './helpers/form-stubs'

const consent = vi.hoisted(() => ({ current: null as unknown }))
const useAssistantConsent = vi.hoisted(() => vi.fn(() => consent.current))
vi.mock('@features/integrations/assistants/composables/assistant-consent', () => ({ useAssistantConsent }))

import AssistantConsent from '@features/integrations/assistants/components/AssistantConsent.vue'

const REQUEST = { assistant: 'Claude', email: 'me@work.test', returnsTo: 'claude.ai', isKnownAddress: true }

const useConsent = (overrides: Record<string, unknown> = {}) => {
  const actions = { load: vi.fn(), allow: vi.fn(), deny: vi.fn() }
  consent.current = { request: ref(REQUEST), isLoading: ref(false), isBusy: ref(false), error: ref(null), ...actions, ...overrides }
  return actions
}

const mountCard = () => mount(AssistantConsent, { props: { authorizationId: 'auth-1' }, global: { stubs: formStubs } })

beforeEach(() => useAssistantConsent.mockClear())

describe('assistant consent card', () => {
  it('says who asks, for which account, what it reads and where the answer goes', () => {
    const { load } = useConsent()
    const text = mountCard().text()

    expect(load).toHaveBeenCalledTimes(1)
    expect(useAssistantConsent).toHaveBeenCalledWith('auth-1')
    expect(text).toContain('Claude')
    expect(text).toContain('me@work.test')
    expect(text).toContain('claude.ai')
    expect(text).toContain('Your events')
    expect(text).toContain('Your notes')
    expect(text).toContain('cannot change or delete anything unless you allow that later')
  })

  it('sends the answer', async () => {
    const { allow, deny } = useConsent()
    const card = mountCard()

    await card.get('[data-testid="consent-allow"]').trigger('click')
    expect(allow).toHaveBeenCalledTimes(1)
    await card.get('[data-testid="consent-deny"]').trigger('click')
    expect(deny).toHaveBeenCalledTimes(1)
  })

  it('warns only about an address Planify does not know', () => {
    useConsent()
    expect(mountCard().find('[data-testid="consent-warning"]').exists()).toBe(false)

    useConsent({ request: ref({ ...REQUEST, returnsTo: 'evil.test', isKnownAddress: false }) })
    expect(mountCard().get('[data-testid="consent-warning"]').text()).toContain('evil.test')
  })

  it('shows a name with markup as plain text', () => {
    useConsent({ request: ref({ ...REQUEST, assistant: '<img src=x>' }) })
    const card = mountCard()

    expect(card.find('img').exists()).toBe(false)
    expect(card.text()).toContain('<img src=x>')
  })

  it('shows only the reason when there is nothing to answer', () => {
    useConsent({ request: ref(null), error: ref('This request has expired') })
    const card = mountCard()

    expect(card.get('[data-testid="consent-error"]').text()).toContain('This request has expired')
    expect(card.find('[data-testid="consent-allow"]').exists()).toBe(false)
  })

  it('locks both buttons while the answer is sent', () => {
    useConsent({ isBusy: ref(true) })
    const card = mountCard()

    expect(card.get('[data-testid="consent-allow"]').attributes('disabled')).toBeDefined()
    expect(card.get('[data-testid="consent-deny"]').attributes('disabled')).toBeDefined()
  })
})
