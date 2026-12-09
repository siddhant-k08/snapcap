import { createLimit, guard } from '../_shared/limit.ts'
import { sessionKey } from '../_shared/token.ts'
import { verifySiws } from './chain.bundle.js'
import { type Deps, handle, type Issued } from './handler.ts'

declare const Deno: {
  env: { get: (name: string) => string | undefined }
  serve: (handler: (request: Request) => Promise<Response>) => void
}

function env(name: string) {
  const value = Deno.env.get(name)
  if (!value) throw new Error(`Missing environment variable ${name}`)
  return value
}

const table = `${env('SUPABASE_URL')}/rest/v1/siws_nonces`
const serviceKey = env('SUPABASE_SERVICE_ROLE_KEY')
const dbHeaders = { apikey: serviceKey, authorization: `Bearer ${serviceKey}`, 'content-type': 'application/json' }
// Derived from a secret every function already has, so there is no extra secret to manage.
const key = await sessionKey(serviceKey)

const deps: Deps = {
  key,
  nonce: () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join(''),
  nonces: {
    async put(issued) {
      // Old, unused payloads are cleared as new ones are issued.
      await fetch(`${table}?expires_at=lt.${new Date().toISOString()}`, { headers: dbHeaders, method: 'DELETE' })
      const res = await fetch(table, {
        body: JSON.stringify({ expires_at: issued.expirationTime, nonce: issued.nonce, payload: issued }),
        headers: dbHeaders,
        method: 'POST',
      })
      if (!res.ok) throw new Error(`nonce write failed: ${res.status}`)
    },
    async take(nonce) {
      // One DELETE ... RETURNING: two requests racing for the same nonce cannot both get it.
      const res = await fetch(`${table}?nonce=eq.${nonce}&expires_at=gt.${new Date().toISOString()}`, {
        headers: { ...dbHeaders, prefer: 'return=representation' },
        method: 'DELETE',
      })
      if (!res.ok) throw new Error(`nonce take failed: ${res.status}`)
      const rows: { payload: Issued }[] = await res.json()
      return rows[0]?.payload
    },
  },
  now: () => Date.now(),
  verify: verifySiws,
}

// Sign-ins are rare; this stops nonce flooding.
const limit = createLimit(env('SUPABASE_URL'), serviceKey)

Deno.serve(guard(limit, 'session', [{ max: 30, seconds: 600 }], (request) => handle(request, deps)))
