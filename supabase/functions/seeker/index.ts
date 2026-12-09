import { createLimit, guard } from '../_shared/limit.ts'
import { type Deps, handle, type Profile } from './handler.ts'
import { createChain } from './chain.bundle.js'

declare const Deno: {
  env: { get: (name: string) => string | undefined }
  serve: (handler: (request: Request) => Promise<Response>) => void
}

function env(name: string) {
  const value = Deno.env.get(name)
  if (!value) throw new Error(`Missing environment variable ${name}`)
  return value
}

const TTL_MS = 3_600_000
const table = `${env('SUPABASE_URL')}/rest/v1/seeker_cache`
const serviceKey = env('SUPABASE_SERVICE_ROLE_KEY')
const dbHeaders = { apikey: serviceKey, authorization: `Bearer ${serviceKey}`, 'content-type': 'application/json' }
// A paid mainnet RPC can be set as a secret; the public endpoint is enough at demo scale, with the cache in front.
const { lookup, resolve } = createChain(Deno.env.get('SOLANA_MAINNET_RPC_URL') ?? 'https://api.mainnet-beta.solana.com')

const deps: Deps = {
  cache: {
    async get(wallets) {
      const since = new Date(Date.now() - TTL_MS).toISOString()
      const list = wallets.map((w) => `"${w}"`).join(',')
      const res = await fetch(`${table}?select=wallet,sgt,skr&wallet=in.(${list})&checked_at=gte.${since}`, {
        headers: dbHeaders,
      })
      if (!res.ok) throw new Error(`cache read failed: ${res.status}`)
      const rows: { sgt: boolean; skr: string | null; wallet: string }[] = await res.json()
      return new Map(rows.map((r): [string, Profile] => [r.wallet, { sgt: r.sgt, skr: r.skr }]))
    },
    async set(wallet, profile) {
      const res = await fetch(table, {
        body: JSON.stringify({ ...profile, checked_at: new Date().toISOString(), wallet }),
        headers: { ...dbHeaders, prefer: 'resolution=merge-duplicates' },
        method: 'POST',
      })
      if (!res.ok) throw new Error(`cache write failed: ${res.status}`)
    },
  },
  lookup,
  resolve,
}

// Each uncached wallet costs mainnet RPC calls.
const limit = createLimit(env('SUPABASE_URL'), serviceKey)

Deno.serve(guard(limit, 'seeker', [{ max: 120, seconds: 60 }], (request) => handle(request, deps)))
