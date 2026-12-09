import { createLimit, guard } from '../_shared/limit.ts'
import { sessionKey } from '../_shared/token.ts'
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

const table = `${env('SUPABASE_URL')}/rest/v1/scans`
const serviceKey = env('SUPABASE_SERVICE_ROLE_KEY')
const dbHeaders = { apikey: serviceKey, authorization: `Bearer ${serviceKey}`, 'content-type': 'application/json' }

const deps: Deps = {
  async insert(rows) {
    const res = await fetch(table, {
      body: JSON.stringify(rows),
      headers: { ...dbHeaders, prefer: 'return=minimal' },
      method: 'POST',
    })
    if (!res.ok) throw new Error(`scan insert failed: ${res.status} ${await res.text()}`)
  },
  key: await sessionKey(serviceKey),
  now: () => Date.now(),
}

// One spot per scan, plus queued ones; more than this is not a person scanning.
const limit = createLimit(env('SUPABASE_URL'), serviceKey)

Deno.serve(guard(limit, 'spot', [{ max: 60, seconds: 3600 }], (request) => handle(request, deps)))
