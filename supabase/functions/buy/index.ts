import { createLimit, guard } from '../_shared/limit.ts'
import { createBuyer } from './chain.bundle.js'
import { type Deps, handle } from './handler.ts'

declare const Deno: {
  env: { get: (name: string) => string | undefined }
  serve: (handler: (request: Request) => Promise<Response>) => void
}

function env(name: string) {
  const value = Deno.env.get(name)
  if (!value) throw new Error(`Missing environment variable ${name}`)
  return value
}

const supabaseUrl = env('SUPABASE_URL')
const serviceKey = env('SUPABASE_SERVICE_ROLE_KEY')
const dbHeaders = { apikey: serviceKey, authorization: `Bearer ${serviceKey}`, 'content-type': 'application/json' }

// Prices come through our own CoinGecko proxy, so they share its cache.
async function get(path: string) {
  const response = await fetch(`${supabaseUrl}/functions/v1/cg${path}`)
  if (!response.ok) throw new Error(`cg ${path} failed: ${response.status}`)
  return response.json()
}

const prepare = await createBuyer({
  get,
  rpcUrl: 'https://api.devnet.solana.com',
  // The faucet treasury doubles as the mirror mints' authority.
  // The treasury: mint authority for every mirror token. The name is historical; the faucet has its own key now.
  secretKey: new Uint8Array(JSON.parse(env('FAUCET_SECRET_KEY'))),
})

const deps: Deps = {
  prepare,
  async record({ asset, mint }) {
    const res = await fetch(`${supabaseUrl}/rest/v1/mirror_mints`, {
      body: JSON.stringify({
        asset_key: asset.coinId ?? asset.solanaMint,
        coin_id: asset.coinId ?? null,
        mint,
        name: asset.name,
        solana_mint: asset.solanaMint ?? null,
        symbol: asset.symbol,
      }),
      headers: { ...dbHeaders, prefer: 'resolution=ignore-duplicates' },
      method: 'POST',
    })
    if (!res.ok) throw new Error(`mirror_mints insert failed: ${res.status}`)
  },
}

// Each prepared buy is signed by the treasury.
const limit = createLimit(supabaseUrl, serviceKey)

Deno.serve(guard(limit, 'buy', [{ max: 20, seconds: 3600 }], (request) => handle(request, deps)))
