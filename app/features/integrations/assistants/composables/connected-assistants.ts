import { ref } from 'vue'
import { useDb } from '@shared/api/supabase'
import { ASSISTANT_ERROR_MESSAGES } from '../constants'
import { assistantName } from '../helpers/assistant'

export type ConnectedAssistant = { id: string; name: string; connectedAt: string }

export const useConnectedAssistants = () => {
  const { oauth } = useDb().auth
  const supabaseUrl = String(useRuntimeConfig().public.supabaseUrl ?? '').replace(/\/+$/, '')
  const address = `${supabaseUrl}/functions/v1/mcp`
  const signInAddress = `${supabaseUrl}/auth/v1/.well-known/oauth-authorization-server`
  const claudeCodeConfig = { type: 'http', url: address, oauth: { authServerMetadataUrl: signInAddress } }
  const claudeCodeCommand = `claude mcp add-json --scope user planify '${JSON.stringify(claudeCodeConfig)}'`
  const agentPrompt = [
    'Connect Planify to this app as a remote MCP server.',
    `Address: ${address}`,
    `OAuth metadata: ${signInAddress}`,
    'Then open the sign-in page in my browser and wait until I allow access.',
  ].join('\n')

  const assistants = ref<ConnectedAssistant[] | null>(null)
  const isLoading = ref(false)
  const isBusy = ref(false)
  const error = ref<string | null>(null)

  const load = async () => {
    isLoading.value = true
    error.value = null

    try {
      const { data, error: failure } = await oauth.listGrants()
      if (failure || !data) throw failure

      assistants.value = data
        .map((grant) => ({ id: grant.client.id, name: assistantName(grant.client.name), connectedAt: grant.granted_at }))
        .sort((left, right) => Date.parse(right.connectedAt) - Date.parse(left.connectedAt))
    } catch {
      error.value = ASSISTANT_ERROR_MESSAGES.notLoaded
    } finally {
      isLoading.value = false
    }
  }

  const disconnect = async (id: string) => {
    if (isBusy.value) return

    isBusy.value = true
    error.value = null

    try {
      const { error: failure } = await oauth.revokeGrant({ clientId: id })
      if (failure) throw failure

      assistants.value = assistants.value?.filter((assistant) => assistant.id !== id) ?? null
    } catch {
      error.value = ASSISTANT_ERROR_MESSAGES.notDisconnected
    } finally {
      isBusy.value = false
    }
  }

  return { address, claudeCodeCommand, agentPrompt, assistants, isLoading, isBusy, error, load, disconnect }
}
