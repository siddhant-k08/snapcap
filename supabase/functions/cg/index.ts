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

const table = `${env('SUPABASE_URL')}/rest/v1/cg_cache`
const serviceKey = env('SUPABASE_SERVICE_ROLE_KEY')
const dbHeaders = { apikey: serviceKey, authorization: `Bearer ${serviceKey}`, 'content-type': 'application/json' }

const cache: Deps['cache'] = {
  async get(key) {
    const res = await fetch(`${table}?select=body,expires_at&key=eq.${encodeURIComponent(key)}`, {
      headers: dbHeaders,
    })
    if (!res.ok) throw new Error(`cache read failed: ${res.status}`)
    const [row] = await res.json()
    return row && { body: row.body, expiresAt: Date.parse(row.expires_at) }
  },
  async set(key, entry) {
    const res = await fetch(table, {
      body: JSON.stringify({ body: entry.body, expires_at: new Date(entry.expiresAt).toISOString(), key }),
      headers: { ...dbHeaders, prefer: 'resolution=merge-duplicates' },
      method: 'POST',
    })
    if (!res.ok) console.error(`cache write failed: ${res.status}`)
  },
}

const deps: Deps = { apiKey: env('COINGECKO_API_KEY'), cache, fetch, now: Date.now }

Deno.serve((request) => handle(request, deps))
