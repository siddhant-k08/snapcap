export interface Profile {
  /** Holds a Seeker Genesis Token on mainnet. */
  sgt: boolean
  /** Primary .skr name, if the wallet has chosen one. */
  skr: string | null
}

export interface Deps {
  cache: {
    /** Fresh entries only. */
    get: (wallets: string[]) => Promise<Map<string, Profile>>
    set: (wallet: string, profile: Profile) => Promise<void>
  }
  lookup: (wallet: string) => Promise<Profile>
  /** A .skr name's owner, or null when it is not registered. Throws when the RPC fails. */
  resolve: (name: string) => Promise<string | null>
}

export const MAX_WALLETS = 50
const WALLET = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/
// Few at a time: the public mainnet RPC rate-limits bursts.
const CONCURRENCY = 4

function json(body: object, status = 200) {
  return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' }, status })
}

const LABEL = /^[a-z0-9-]{1,63}$/

/** "Alice", "@alice" and "alice.skr" all mean alice.skr. Anything else is not a name. */
function normalizeName(value: unknown) {
  if (typeof value !== 'string') return undefined
  const label = value
    .trim()
    .replace(/^@/, '')
    .toLowerCase()
    .replace(/\.skr$/, '')
  return LABEL.test(label) ? `${label}.skr` : undefined
}

/**
 * Display data only (a badge and a name beside a scan). It proves nothing about the caller, so it never gates
 * anything: any entitlement would need Sign-in-with-Solana and a server-side check instead.
 */
export async function handle(request: Request, deps: Deps): Promise<Response> {
  if (request.method !== 'POST') return json({ error: 'method not allowed' }, 405)

  const body = await request.json().catch(() => null)

  // Search: a name to its owner. Never cached, since .skr names move and the result may be used to find a payee.
  if (body && 'name' in body) {
    const name = normalizeName(body.name)
    if (!name) return json({ error: 'invalid name' }, 400)
    try {
      const address = await deps.resolve(name)
      return address ? json({ address, name }) : json({ error: 'not registered' }, 404)
    } catch (error) {
      console.error('seeker resolve failed', name, error)
      return json({ error: 'could not look up that name' }, 503)
    }
  }

  const input: unknown = body?.wallets
  if (
    !Array.isArray(input) ||
    input.length > MAX_WALLETS ||
    !input.every((w) => typeof w === 'string' && WALLET.test(w))
  ) {
    return json({ error: 'invalid wallets' }, 400)
  }

  const wallets = [...new Set(input as string[])]
  const profiles: Record<string, Profile> = Object.fromEntries(await deps.cache.get(wallets).catch(() => new Map()))
  const missing = wallets.filter((w) => !(w in profiles))

  for (let i = 0; i < missing.length; i += CONCURRENCY) {
    await Promise.all(
      missing.slice(i, i + CONCURRENCY).map(async (wallet) => {
        try {
          const profile = await deps.lookup(wallet)
          profiles[wallet] = profile
          await deps.cache.set(wallet, profile).catch((error) => console.error('seeker cache write failed', error))
        } catch (error) {
          // An outage must not read as "not a Seeker", so leave the wallet out and do not cache it.
          console.error('seeker lookup failed', wallet, error)
        }
      }),
    )
  }

  return json({ profiles })
}
