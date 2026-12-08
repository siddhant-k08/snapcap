export const DAILY_LIMIT = 100

export interface Deps {
  /** Records the wallet. Returns false if it was already funded. */
  claim: (address: string) => Promise<boolean>
  claimedToday: () => Promise<number>
  release: (address: string) => Promise<void>
  /** Sends devnet SOL and returns the transaction signature. */
  send: (address: string) => Promise<string>
}

const ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/

function json(body: object, status = 200) {
  return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' }, status })
}

export async function handle(request: Request, deps: Deps): Promise<Response> {
  if (request.method !== 'POST') return json({ error: 'method not allowed' }, 405)

  const body = await request.json().catch(() => null)
  const address: unknown = body?.address
  if (typeof address !== 'string' || !ADDRESS.test(address)) return json({ error: 'invalid address' }, 400)

  if ((await deps.claimedToday()) >= DAILY_LIMIT) return json({ error: 'daily limit reached' }, 429)
  if (!(await deps.claim(address))) return json({ error: 'already funded' }, 409)

  try {
    return json({ signature: await deps.send(address) })
  } catch (error) {
    console.error(error)
    await deps.release(address)
    return json({ error: 'transfer failed' }, 502)
  }
}
