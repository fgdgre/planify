import { afterEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { formStubs } from './helpers/form-stubs'

const connected = vi.hoisted(() => ({ current: null as unknown }))
vi.mock('@features/integrations/assistants/composables/connected-assistants', () => ({ useConnectedAssistants: () => connected.current }))

import AssistantSettings from '@features/integrations/assistants/components/AssistantSettings.vue'

const ADDRESS = 'https://ref.supabase.test/functions/v1/mcp'
const COMMAND = `claude mcp add --transport http --scope user planify ${ADDRESS}`
const PROMPT = `Connect Planify\nAddress: ${ADDRESS}`
const CLAUDE = { id: '1', name: 'Claude', connectedAt: '2026-12-20T10:00:00Z' }

const useList = (overrides: Record<string, unknown> = {}) => {
  const actions = { load: vi.fn(), disconnect: vi.fn() }
  connected.current = { address: ADDRESS, claudeCodeCommand: COMMAND, agentPrompt: PROMPT, assistants: ref([CLAUDE]), isLoading: ref(false), isBusy: ref(false), error: ref(null), ...actions, ...overrides }
  return actions
}

const mountCard = () => mount(AssistantSettings, { global: { stubs: formStubs } })

afterEach(() => vi.unstubAllGlobals())

describe('assistant settings card', () => {
  it('shows the address and copies it', async () => {
    const { load } = useList()
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    const card = mountCard()

    expect(load).toHaveBeenCalledTimes(1)
    expect(card.get('[data-testid="assistant-address"]').text()).toBe(ADDRESS)

    await card.get('[data-testid="assistant-address-copy"]').trigger('click')
    await flushPromises()
    expect(writeText).toHaveBeenCalledWith(ADDRESS)
    expect(card.get('[data-testid="assistant-address-copy"]').text()).toBe('Copied')
  })

  it('offers a command for Claude Code and marks only what was copied', async () => {
    useList()
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    const card = mountCard()

    expect(card.get('[data-testid="assistant-command"]').text()).toBe(COMMAND)
    await card.get('[data-testid="assistant-command-copy"]').trigger('click')
    await flushPromises()

    expect(writeText).toHaveBeenCalledWith(COMMAND)
    expect(card.get('[data-testid="assistant-command-copy"]').text()).toBe('Copied')
    expect(card.get('[data-testid="assistant-address-copy"]').text()).toBe('Copy')
  })

  it('shows the prompt for an agent and copies it with its lines', async () => {
    useList()
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    const card = mountCard()

    expect(card.get('[data-testid="assistant-prompt"]').element.textContent).toBe(PROMPT)
    await card.get('[data-testid="assistant-prompt-copy"]').trigger('click')
    expect(writeText).toHaveBeenCalledWith(PROMPT)
  })

  it('does not say Copied when the browser refused', async () => {
    useList()
    vi.stubGlobal('navigator', { clipboard: { writeText: vi.fn().mockRejectedValue(new Error('denied')) } })
    const card = mountCard()

    await card.get('[data-testid="assistant-address-copy"]').trigger('click')
    await flushPromises()
    expect(card.get('[data-testid="assistant-address-copy"]').text()).toBe('Copy')
  })

  it('lists assistants and disconnects the chosen one', async () => {
    const { disconnect } = useList()
    const card = mountCard()

    expect(card.get('[data-testid="assistant-1"]').text()).toContain('Claude')
    expect(card.get('[data-testid="assistant-1"]').text()).toContain('Dec 20, 2026')
    await card.get('[data-testid="assistant-disconnect-1"]').trigger('click')
    expect(disconnect).toHaveBeenCalledWith('1')
  })

  it('says when there are none, but not when the list could not be read', () => {
    useList({ assistants: ref([]) })
    expect(mountCard().text()).toContain('No connected assistants yet.')

    useList({ assistants: ref(null), error: ref('Could not load') })
    const card = mountCard()
    expect(card.text()).not.toContain('No connected assistants yet.')
    expect(card.get('[data-testid="assistant-error"]').text()).toContain('Could not load')
  })
})
