import { createLimit, guard } from '../_shared/limit.ts'
import { type Deps, handle } from './handler.ts'
import { sendDevnetSol } from './send.bundle.js'

declare const Deno: {
  env: { get: (name: string) => string | undefined }
  serve: (handler: (request: Request) => Promise<Response>) => void
}

function env(name: string) {
  const value = Deno.env.get(name)
  if (!value) throw new Error(`Missing environment variable ${name}`)
  return value
}

const table = `${env('SUPABASE_URL')}/rest/v1/faucet_claims`
const serviceKey = env('SUPABASE_SERVICE_ROLE_KEY')
const dbHeaders = { apikey: serviceKey, authorization: `Bearer ${serviceKey}`, 'content-type': 'application/json' }
// The faucet has its own wallet, so payouts to new users and the buy/sell treasury never share a balance.
const secretKey = new Uint8Array(JSON.parse(env('FAUCET_WALLET_SECRET_KEY')))

async function db(query: string, init: RequestInit) {
  const res = await fetch(`${table}${query}`, { ...init, headers: { ...dbHeaders, ...init.headers } })
  if (!res.ok && res.status !== 409) throw new Error(`faucet_claims ${init.method} failed: ${res.status}`)
  return res
}

const deps: Deps = {
  async claim(address) {
    const res = await db('', { body: JSON.stringify({ address }), method: 'POST' })
    return res.status !== 409
  },
  async claimedToday() {
    const since = new Date(Date.now() - 86_400_000).toISOString()
    const res = await db(`?select=address&created_at=gte.${since}`, {
      headers: { prefer: 'count=exact' },
      method: 'HEAD',
    })
    return Number(res.headers.get('content-range')?.split('/')[1] ?? 0)
  },
  async release(address) {
    await db(`?address=eq.${address}`, { method: 'DELETE' })
  },
  send: (address) => sendDevnetSol(secretKey, address),
}

// Fake Wallet makes a new address on every sign-in, so the per-wallet rule alone can be farmed.
const limit = createLimit(env('SUPABASE_URL'), serviceKey)

Deno.serve(guard(limit, 'faucet', [{ max: 3, seconds: 86_400 }], (request) => handle(request, deps)))
