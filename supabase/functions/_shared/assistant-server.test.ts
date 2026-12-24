import { assertEquals, assertStringIncludes } from 'jsr:@std/assert@1'
import { type AssistantServerOptions, createAssistantServer } from './assistant-server.ts'
import type { AssistantStore } from './assistant-tools.ts'

const URL_BASE = 'https://ref.supabase.test'
const ENDPOINT = `${URL_BASE}/functions/v1/mcp`
const METADATA = `${ENDPOINT}/oauth-protected-resource`

const emptyStore: AssistantStore = {
  preferences: () => Promise.resolve({ timeZone: 'Europe/Warsaw' }),
  eventsBetween: () => Promise.resolve([]),
  searchNotes: () => Promise.resolve([]),
  searchEvents: () => Promise.resolve({ fromToday: [], beforeToday: [] }),
  findNote: () => Promise.resolve(null),
  findEvent: () => Promise.resolve(null),
  change: () => Promise.reject(new Error('not expected')),
  restore: () => Promise.reject(new Error('not expected')),
}

const serverWith = (over: Partial<AssistantServerOptions> = {}) =>
  createAssistantServer({
    supabaseUrl: URL_BASE,
    identify: (token) => Promise.resolve(token === 'good' ? { clientId: 'client-1', expiresAt: Date.now() / 1000 + 600 } : null),
    storeFor: () => emptyStore,
    ...over,
  })

const call = (method: string, params: Record<string, unknown> = {}, token: string | null = 'good') =>
  new Request('http://edge/mcp', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      'MCP-Protocol-Version': '2025-06-18',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  })

const answerOf = async (response: Response) => {
  const text = await response.text()
  const data = text.startsWith('{') ? text : text.split('\n').find((line) => line.startsWith('data: {'))!.slice(6)
  return JSON.parse(data)
}

Deno.test('the metadata tells an assistant where to sign in', async () => {
  const response = await serverWith()(new Request('http://edge/mcp/oauth-protected-resource'))

  assertEquals(response.status, 200)
  assertEquals(response.headers.get('Access-Control-Allow-Origin'), '*')
  assertEquals(await response.json(), {
    resource: ENDPOINT,
    resource_name: 'Planify',
    authorization_servers: [`${URL_BASE}/auth/v1`],
    bearer_methods_supported: ['header'],
  })
})

Deno.test('a request without a valid token is told where the metadata is', async () => {
  for (const token of [null, 'bad']) {
    const response = await serverWith()(call('tools/list', {}, token))
    await response.body?.cancel()

    assertEquals(response.status, 401)
    assertStringIncludes(response.headers.get('WWW-Authenticate') ?? '', `resource_metadata="${METADATA}"`)
  }
})

Deno.test('the session of a person in the app is not an assistant', async () => {
  const response = await serverWith({ identify: () => Promise.resolve({ clientId: null, expiresAt: Date.now() / 1000 + 600 }) })(call('tools/list'))
  await response.body?.cancel()
  assertEquals(response.status, 401)
})

Deno.test('a failure to check the token is not reported as a bad token', async () => {
  const response = await serverWith({ identify: () => Promise.reject(new Error('auth is down')) })(call('tools/list'))
  assertEquals(response.status, 500)
  assertEquals((await response.text()).includes('auth is down'), false)
})

Deno.test('a browser may ask first', async () => {
  const response = await serverWith()(new Request('http://edge/mcp', { method: 'OPTIONS' }))
  assertEquals(response.status, 204)
  assertStringIncludes(response.headers.get('Access-Control-Allow-Headers') ?? '', 'authorization')
})

Deno.test('it says which tools only read and which can overwrite or delete', async () => {
  const { result } = await answerOf(await serverWith()(call('tools/list')))
  const kindOf = ({ annotations }: { annotations: { readOnlyHint: boolean; destructiveHint: boolean } }) =>
    annotations.readOnlyHint ? 'reads' : annotations.destructiveHint ? 'changes' : 'creates'

  assertEquals(Object.fromEntries(result.tools.map((tool: { name: string; annotations: never }) => [tool.name, kindOf(tool)])), {
    list_events: 'reads',
    upcoming_events: 'reads',
    search_events: 'reads',
    get_event: 'reads',
    search_notes: 'reads',
    get_note: 'reads',
    create_event: 'creates',
    update_event: 'changes',
    delete_event: 'changes',
    remove_cancelled_event: 'changes',
    create_note: 'creates',
    update_note: 'changes',
    replace_in_note: 'changes',
    delete_note: 'changes',
    change_note_links: 'changes',
    undo_change: 'changes',
  })
})

Deno.test('a change goes to the store of the token that asked', async () => {
  const seen: unknown[] = []
  const server = serverWith({
    storeFor: (token) => ({
      ...emptyStore,
      change: (name, input) => {
        seen.push([token, name, input])
        return Promise.resolve({ id: 'note-1', change_id: 'change-1' })
      },
    }),
  })
  const { result } = await answerOf(await server(call('tools/call', { name: 'create_note', arguments: { title: 'Plan', text: 'Hi' } })))

  assertEquals(seen, [['good', 'assistant_create_note', { new_title: 'Plan', new_content: '<p>Hi</p>', event_ids: [] }]])
  assertEquals(JSON.parse(result.content[0].text), { changed: true, change_id: 'change-1', note: { id: 'note-1' } })
})

Deno.test('a tool answers from the store of the token that asked', async () => {
  const tokens: string[] = []
  const server = serverWith({
    storeFor: (token) => {
      tokens.push(token)
      return emptyStore
    },
  })
  const { result } = await answerOf(await server(call('tools/call', { name: 'list_events', arguments: { from: '2026-12-22' } })))

  assertEquals(tokens, ['good'])
  assertEquals(JSON.parse(result.content[0].text).events, [])
})

Deno.test('a mistake in the question is explained to the assistant', async () => {
  const { result } = await answerOf(await serverWith()(call('tools/call', { name: 'list_events', arguments: { from: 'today' } })))

  assertEquals(result.isError, true)
  assertStringIncludes(result.content[0].text, 'YYYY-MM-DD')
})

Deno.test('a database error does not reach the assistant', async () => {
  const server = serverWith({ storeFor: () => ({ ...emptyStore, findNote: () => Promise.reject(new Error('relation secrets')) }) })
  const { result } = await answerOf(
    await server(call('tools/call', { name: 'get_note', arguments: { id: '20000000-0000-4000-8000-000000000001' } })),
  )

  assertEquals(result.isError, true)
  assertEquals(result.content[0].text, 'Planify could not answer right now. Try again later.')
})
