/** Counts one hit against a key in a fixed window; true while the count is within `max`. */
export type Limit = (key: string, max: number, seconds: number) => Promise<boolean>

export interface Rule {
  max: number
  seconds: number
}

/**
 * The caller's IP. Supabase sits behind Cloudflare, which sets cf-connecting-ip itself. A caller can send its own
 * X-Forwarded-For, but the gateway appends the real address, so only the last entry is trusted.
 */
export function clientIp(request: Request) {
  const cloudflare = request.headers.get('cf-connecting-ip')?.trim()
  if (cloudflare) return cloudflare
  const forwarded = request.headers.get('x-forwarded-for')
  return forwarded?.split(',').at(-1)?.trim() || 'unknown'
}

export function tooMany(retryAfter: number) {
  return new Response(JSON.stringify({ error: 'too many requests', retryAfter }), {
    headers: { 'content-type': 'application/json', 'retry-after': String(retryAfter) },
    status: 429,
  })
}

/**
 * Wraps a function's handler in per-IP limits. If the limiter itself fails the request goes through: a database
 * hiccup should not take the app down, and the paid APIs behind it keep their own caps.
 */
export function guard(
  limit: Limit,
  name: string,
  rules: Rule[],
  handler: (request: Request) => Promise<Response>,
): (request: Request) => Promise<Response> {
  return async (request) => {
    const ip = clientIp(request)
    for (const { max, seconds } of rules) {
      try {
        if (!(await limit(`${name}:${ip}:${seconds}`, max, seconds))) return tooMany(seconds)
      } catch (error) {
        console.error('rate limit check failed', error)
      }
    }
    return handler(request)
  }
}

/** The limiter backed by the hit_rate_limit Postgres function, which counts atomically. */
export function createLimit(supabaseUrl: string, serviceKey: string): Limit {
  return async (key, max, seconds) => {
    const response = await fetch(`${supabaseUrl}/rest/v1/rpc/hit_rate_limit`, {
      body: JSON.stringify({ p_key: key, p_max: max, p_seconds: seconds }),
      headers: { apikey: serviceKey, authorization: `Bearer ${serviceKey}`, 'content-type': 'application/json' },
      method: 'POST',
    })
    if (!response.ok) throw new Error(`rate limit check failed: ${response.status}`)
    return (await response.json()) === true
  }
}
