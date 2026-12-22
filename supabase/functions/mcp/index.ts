import { createAssistantServer } from '../_shared/assistant-server.ts'
import { createAssistantStore } from '../_shared/assistant-store.ts'
import { readTokenClaims } from '../_shared/assistant-token.ts'
import { createUserClient, getEnv } from '../_shared/google.ts'

const identify = async (token: string) => {
  const { data, error } = await createUserClient(`Bearer ${token}`).auth.getUser(token)

  if (error && !(error.status && error.status >= 400 && error.status < 500 && error.status !== 429)) throw error

  return data.user ? readTokenClaims(token) : null
}

Deno.serve(
  createAssistantServer({
    supabaseUrl: Deno.env.get('MCP_PUBLIC_URL') ?? getEnv('SUPABASE_URL'),
    identify,
    storeFor: (token) => createAssistantStore(createUserClient(`Bearer ${token}`)),
  }),
)
