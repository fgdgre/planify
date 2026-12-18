import { FunctionsHttpError } from '@supabase/supabase-js'
import { useDb } from '@shared/api/supabase'
import type { ApiFunction } from '@shared/constants/api'

export class EdgeFunctionError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
  ) {
    super(`Edge function failed: ${code} (${status})`)
    this.name = 'EdgeFunctionError'
  }
}

export type EdgeFunctionRequest = {
  method?: 'GET' | 'POST'
  query?: Record<string, string>
  body?: Record<string, unknown>
}

async function toEdgeFunctionError({ context }: FunctionsHttpError): Promise<EdgeFunctionError> {
  const response = context as Response
  let payload: { error?: unknown } | null = null

  try {
    payload = await response.json()
  } catch {
    payload = null
  }

  return new EdgeFunctionError(response.status, typeof payload?.error === 'string' ? payload.error : 'request_failed')
}

export async function callEdgeFunction<T = Record<string, unknown>>(
  name: ApiFunction,
  { method = 'POST', query, body }: EdgeFunctionRequest = {},
): Promise<T> {
  const path = query ? `${name}?${new URLSearchParams(query)}` : name
  const { data, error } = await useDb().functions.invoke<T>(path, { method, body })

  if (error) {
    throw error instanceof FunctionsHttpError ? await toEdgeFunctionError(error) : error
  }

  return data as T
}
