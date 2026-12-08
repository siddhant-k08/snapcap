import { type Deps, handle } from './handler.ts'
import { gemini, groq } from './providers.ts'

declare const Deno: {
  env: { get: (name: string) => string | undefined }
  serve: (handler: (request: Request) => Promise<Response>) => void
}

function env(name: string) {
  const value = Deno.env.get(name)
  if (!value) throw new Error(`Missing environment variable ${name}`)
  return value
}

const table = `${env('SUPABASE_URL')}/rest/v1/vision_cache`
const serviceKey = env('SUPABASE_SERVICE_ROLE_KEY')
const dbHeaders = { apikey: serviceKey, authorization: `Bearer ${serviceKey}`, 'content-type': 'application/json' }

const deps: Deps = {
  cache: {
    async get(hash) {
      const res = await fetch(`${table}?select=result&hash=eq.${hash}`, { headers: dbHeaders })
      if (!res.ok) throw new Error(`cache read failed: ${res.status}`)
      return (await res.json())[0]?.result
    },
    async set(hash, result) {
      const res = await fetch(table, {
        body: JSON.stringify({ hash, result }),
        headers: { ...dbHeaders, prefer: 'resolution=merge-duplicates' },
        method: 'POST',
      })
      if (!res.ok) console.error(`cache write failed: ${res.status}`)
    },
  },
  providers: [gemini(env('GEMINI_API_KEY')), groq(env('GROQ_API_KEY'))],
}

Deno.serve((request) => handle(request, deps))
