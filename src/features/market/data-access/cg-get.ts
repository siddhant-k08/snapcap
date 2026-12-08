import type { Get } from '@/features/market/resolve'

export const FUNCTIONS_URL = 'https://cmrxdpzztqbknnikohmw.supabase.co/functions/v1'

export const cgGet: Get = async (path) => {
  const response = await fetch(`${FUNCTIONS_URL}/cg${path}`)
  if (!response.ok) throw new Error(`CoinGecko request failed: ${response.status}`)
  return response.json()
}
