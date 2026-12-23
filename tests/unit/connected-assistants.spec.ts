import { beforeEach, describe, expect, it, vi } from 'vitest'

const oauth = { listGrants: vi.fn(), revokeGrant: vi.fn() }
vi.mock('@shared/api/supabase', () => ({ useDb: () => ({ auth: { oauth } }) }))
vi.stubGlobal('useRuntimeConfig', () => ({ public: { supabaseUrl: 'https://ref.supabase.test/' } }))

const { useConnectedAssistants } = await import('@features/integrations/assistants/composables/connected-assistants')

const grant = (id: string, name: string, granted_at: string) => ({ client: { id, name, uri: '', logo_uri: '' }, scopes: ['email'], granted_at })

beforeEach(() => {
  Object.values(oauth).forEach((method) => method.mockReset())
  oauth.listGrants.mockResolvedValue({
    data: [grant('1', 'Claude', '2026-12-20T10:00:00Z'), grant('2', ' ', '2026-12-22T10:00:00Z')],
    error: null,
  })
  oauth.revokeGrant.mockResolvedValue({ data: {}, error: null })
})

describe('connected assistants', () => {
  it('gives the address to paste into an assistant', () => {
    expect(useConnectedAssistants().address).toBe('https://ref.supabase.test/functions/v1/mcp')
  })

  it('gives the command that adds it to Claude Code', () => {
    expect(useConnectedAssistants().claudeCodeCommand).toBe(
      `claude mcp add-json --scope user planify '{"type":"http","url":"https://ref.supabase.test/functions/v1/mcp","oauth":{"authServerMetadataUrl":"https://ref.supabase.test/auth/v1/.well-known/oauth-authorization-server"}}'`,
    )
  })

  it('gives a prompt with both addresses for other agents', () => {
    const { agentPrompt } = useConnectedAssistants()

    expect(agentPrompt).toContain('Address: https://ref.supabase.test/functions/v1/mcp\n')
    expect(agentPrompt).toContain('OAuth metadata: https://ref.supabase.test/auth/v1/.well-known/oauth-authorization-server\n')
  })

  it('lists them, the newest first', async () => {
    const connected = useConnectedAssistants()
    await connected.load()

    expect(connected.assistants.value).toEqual([
      { id: '2', name: 'An unnamed app', connectedAt: '2026-12-22T10:00:00Z' },
      { id: '1', name: 'Claude', connectedAt: '2026-12-20T10:00:00Z' },
    ])
  })

  it('removes an assistant only after its access is gone', async () => {
    const connected = useConnectedAssistants()
    await connected.load()

    oauth.revokeGrant.mockResolvedValueOnce({ data: null, error: { message: 'x' } })
    await connected.disconnect('1')
    expect(connected.assistants.value).toHaveLength(2)
    expect(connected.error.value).toBeTruthy()

    await connected.disconnect('1')
    expect(oauth.revokeGrant).toHaveBeenLastCalledWith({ clientId: '1' })
    expect(connected.assistants.value?.map(({ id }) => id)).toEqual(['2'])
    expect(connected.error.value).toBeNull()
  })

  it('does not show an empty list when the list could not be read', async () => {
    oauth.listGrants.mockResolvedValue({ data: null, error: { message: 'x' } })
    const connected = useConnectedAssistants()
    await connected.load()

    expect(connected.assistants.value).toBeNull()
    expect(connected.error.value).toBeTruthy()
  })
})
