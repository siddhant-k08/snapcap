import type { Get } from '@/features/market/resolve'
import { responseError } from '@/features/core/errors'

export const SUPABASE_URL = 'https://cmrxdpzztqbknnikohmw.supabase.co'
export const FUNCTIONS_URL = `${SUPABASE_URL}/functions/v1`
// Publishable by design: row-level security decides what it can read and write.
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_gCJ4bQs3ouYUH0vJjbJ4aA_33sgzhmk'

export const cgGet: Get = async (path) => {
  const response = await fetch(`${FUNCTIONS_URL}/cg${path}`)
  if (!response.ok) throw responseError(response.status, null, 'Market data is unavailable right now.')
  return response.json()
}
