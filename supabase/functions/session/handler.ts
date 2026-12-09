import { readToken, signToken } from '../_shared/token.ts'

/** The whole Sign In With Solana payload, fixed by the server so the client cannot choose any of it. */
export interface Issued {
  chainId: string
  domain: string
  expirationTime: string
  issuedAt: string
  nonce: string
  statement: string
  uri: string
  version: string
}

export interface Proof {
  address: string
  signature: number[]
  signedMessage: number[]
}

export interface Deps {
  key: CryptoKey
  nonce: () => string
  nonces: {
    put: (issued: Issued) => Promise<void>
    /** Removes and returns an unexpired payload in one step, so a nonce can never be used twice. */
    take: (nonce: string) => Promise<Issued | undefined>
  }
  now: () => number
  verify: (issued: Issued, proof: Proof) => boolean
}

const NONCE_TTL_MS = 5 * 60_000
const WALLET = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/
const NONCE = /^[A-Za-z0-9]{8,64}$/

function json(body: object, status = 200) {
  return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' }, status })
}

const bytes = (value: unknown, length?: number) =>
  Array.isArray(value) &&
  (length === undefined ? value.length > 0 && value.length <= 2048 : value.length === length) &&
  value.every((b) => Number.isInteger(b) && b >= 0 && b <= 255)

export async function handle(request: Request, deps: Deps): Promise<Response> {
  if (request.method !== 'POST') return json({ error: 'method not allowed' }, 405)
  const body = await request.json().catch(() => null)
  const now = deps.now()

  if (body?.action === 'nonce') {
    const issued: Issued = {
      chainId: 'solana:devnet',
      // Must match the wallet identity's https domain, which hosts the app's Digital Asset Links.
      domain: 'siddhant-k08.github.io',
      expirationTime: new Date(now + NONCE_TTL_MS).toISOString(),
      issuedAt: new Date(now).toISOString(),
      nonce: deps.nonce(),
      statement: 'Sign in to Snapcap. Devnet only, no real funds.',
      uri: 'https://siddhant-k08.github.io/snapcap/',
      version: '1',
    }
    await deps.nonces.put(issued)
    return json(issued)
  }

  if (body?.action === 'verify') {
    const { address, nonce, signature, signedMessage } = body
    // Every field is the caller's choice, so shape checks come before any lookup or signature check.
    if (typeof address !== 'string' || !WALLET.test(address)) return json({ error: 'invalid address' }, 400)
    if (typeof nonce !== 'string' || !NONCE.test(nonce)) return json({ error: 'invalid nonce' }, 400)
    if (!bytes(signature, 64) || !bytes(signedMessage)) return json({ error: 'invalid signature' }, 400)

    const issued = await deps.nonces.take(nonce)
    if (!issued) return json({ error: 'sign-in expired, try again' }, 401)
    if (!deps.verify(issued, { address, signature, signedMessage })) return json({ error: 'signature rejected' }, 401)
    return json(await signToken(address, now, deps.key))
  }

  if (body?.action === 'renew') {
    const wallet = await readToken(body.token, now, deps.key)
    if (!wallet) return json({ error: 'session expired' }, 401)
    return json(await signToken(wallet, now, deps.key))
  }

  return json({ error: 'unknown action' }, 400)
}
