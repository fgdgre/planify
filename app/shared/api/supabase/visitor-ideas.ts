import { API } from '@shared/constants/api'

export const VISITOR_IDEAS_LIMIT_CODE = 'visitor_ideas_limit'

export const addVisitorIdea = async (message: string): Promise<{ error: string | null }> => {
  const { supabaseUrl, supabaseAnonKey } = useRuntimeConfig().public

  try {
    const response = await fetch(`${supabaseUrl}/rest/v1/${API.TABLES.VISITOR_IDEAS}`, {
      method: 'POST',
      headers: { apikey: supabaseAnonKey, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify({ message }),
    })

    return { error: response.ok ? null : await response.text() }
  } catch {
    return { error: 'no_connection' }
  }
}
