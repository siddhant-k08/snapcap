import { createLimit, guard } from '../_shared/limit.ts'
import { createStaker } from './chain.bundle.js'
import { type Deps, handle, type PositionRow } from './handler.ts'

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

const staker = await createStaker({
  get,
  rpcUrl: 'https://api.devnet.solana.com',
  // The treasury (the name is historical): it owns the escrows and puts the SOL into the stake pool.
  secretKey: new Uint8Array(JSON.parse(env('FAUCET_SECRET_KEY'))),
})

const COLUMNS = 'id,wallet,mint,coin_id,solana_mint,symbol,name,lamports'

async function select(filter: string): Promise<PositionRow[]> {
  const response = await fetch(`${supabaseUrl}/rest/v1/stake_positions?select=${COLUMNS}&${filter}`, {
    headers: dbHeaders,
  })
  if (!response.ok) throw new Error(`stake_positions read failed: ${response.status}`)
  const rows = (await response.json()) as (Omit<PositionRow, 'lamports'> & { lamports: number })[]
  return rows.map((row) => ({ ...row, lamports: String(row.lamports) }))
}

// Both values are validated by the handler before they reach a query string.
const deps: Deps = {
  ...staker,
  find: async (id) => (await select(`id=eq.${id}`))[0],
  list: (wallet) => select(`wallet=eq.${wallet}&order=created_at.desc&limit=200`),
  async record(row) {
    const response = await fetch(`${supabaseUrl}/rest/v1/stake_positions`, {
      body: JSON.stringify(row),
      headers: dbHeaders,
      method: 'POST',
    })
    if (!response.ok) throw new Error(`stake_positions insert failed: ${response.status}`)
  },
}

const limit = createLimit(supabaseUrl, serviceKey)
const rules = [
  { max: 30, seconds: 60 },
  { max: 300, seconds: 3600 },
]

Deno.serve(guard(limit, 'stake', rules, (request) => handle(request, deps)))
