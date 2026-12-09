export interface Recognition {
  brand: string | null
  candidate_tickers: string[]
  meme: string | null
  type: 'brand' | 'commodity' | 'meme' | 'other'
}

export interface Image {
  data: string
  mimeType: 'image/jpeg' | 'image/png'
}

export interface Provider {
  name: string
  /** Returns the model's raw text. */
  run: (image: Image) => Promise<string>
}

export interface Deps {
  cache: {
    get: (hash: string) => Promise<Recognition | undefined>
    set: (hash: string, value: Recognition) => Promise<void>
  }
  providers: Provider[]
  /** Whether today's shared budget of model calls has room. Cached answers never count against it. */
  quota?: () => Promise<boolean>
}

// About 1.5 MB of image. The app downscales before sending.
export const MAX_IMAGE_CHARS = 2_000_000
const TYPES = ['brand', 'commodity', 'meme', 'other'] as const

function json(body: object, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json', ...headers }, status })
}

const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim().slice(0, 80) : null)

function parse(output: string): Recognition {
  // Some models think out loud or wrap the JSON in a code fence.
  const body = output.replace(/<think>[\s\S]*?<\/think>/g, '')
  const value = JSON.parse(body.slice(body.indexOf('{'), body.lastIndexOf('}') + 1))
  const type = TYPES.find((t) => t === String(value.type).toLowerCase())
  if (!type) throw new Error('unrecognized response')

  const tickers: unknown[] = Array.isArray(value.candidate_tickers) ? value.candidate_tickers : []
  const clean = tickers
    .filter((t): t is string => typeof t === 'string')
    .map((t) => t.replace(/^\$/, '').toUpperCase())
    .filter((t) => /^[A-Z0-9]{1,10}$/.test(t))

  return { brand: text(value.brand), candidate_tickers: [...new Set(clean)].slice(0, 5), meme: text(value.meme), type }
}

async function sha256(value: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

export async function handle(request: Request, deps: Deps): Promise<Response> {
  if (request.method !== 'POST') return json({ error: 'method not allowed' }, 405)

  const body = await request.json().catch(() => null)
  const data: unknown = body?.image
  if (typeof data !== 'string' || data.length > MAX_IMAGE_CHARS) return json({ error: 'invalid image' }, 400)
  const mimeType = data.startsWith('/9j/') ? 'image/jpeg' : data.startsWith('iVBOR') ? 'image/png' : undefined
  if (!mimeType) return json({ error: 'invalid image' }, 400)

  const hash = await sha256(data)
  const cached = await deps.cache.get(hash).catch(() => undefined)
  if (cached) return json(cached, 200, { 'x-cache': 'HIT' })

  // The free model tiers are shared by every user, so a fresh image waits once today's budget is spent.
  if (deps.quota && !(await deps.quota().catch(() => true))) {
    return json({ error: 'daily recognition limit reached' }, 429)
  }

  for (const provider of deps.providers) {
    try {
      const result = parse(await provider.run({ data, mimeType }))
      await deps.cache.set(hash, result).catch(() => {})
      return json(result, 200, { 'x-cache': 'MISS', 'x-provider': provider.name })
    } catch (error) {
      console.error(provider.name, error)
    }
  }
  return json({ error: 'recognition unavailable' }, 502)
}
