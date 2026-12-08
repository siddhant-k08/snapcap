import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '@/features/market/data-access/cg-get'

const headers = {
  apikey: SUPABASE_PUBLISHABLE_KEY,
  authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
  'content-type': 'application/json',
}

/** Minimal PostgREST access; row-level security limits what the publishable key can do. */
export async function rest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: { ...headers, ...init.headers },
  })
  if (!response.ok) throw new Error(`Database request failed: ${response.status}`)
  return (response.status === 201 || response.status === 204 ? undefined : await response.json()) as T
}
