/** Sessions last 30 days and roll forward on every use, so an active wallet never signs in twice. */
export const TOKEN_TTL_MS = 30 * 86_400_000

const WALLET = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/
const encoder = new TextEncoder()

function toBase64Url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

function fromBase64Url(text: string) {
  const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(binary, (char) => char.charCodeAt(0))
}

/** The HMAC key for session tokens, from a server secret. */
export function sessionKey(secret: string) {
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(`snapcap-session:${secret}`),
    { hash: 'SHA-256', name: 'HMAC' },
    false,
    ['sign', 'verify'],
  )
}

export async function signToken(wallet: string, now: number, key: CryptoKey) {
  const expiresAt = now + TOKEN_TTL_MS
  const payload = toBase64Url(encoder.encode(JSON.stringify({ exp: expiresAt, sub: wallet })))
  const signature = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(payload)))
  return { expiresAt, token: `${payload}.${toBase64Url(signature)}` }
}

/** The wallet a token speaks for, or undefined when it is forged, malformed or expired. */
export async function readToken(token: unknown, now: number, key: CryptoKey): Promise<string | undefined> {
  if (typeof token !== 'string') return undefined
  const parts = token.split('.')
  if (parts.length !== 2) return undefined
  try {
    const valid = await crypto.subtle.verify('HMAC', key, fromBase64Url(parts[1]), encoder.encode(parts[0]))
    if (!valid) return undefined
    const { exp, sub } = JSON.parse(new TextDecoder().decode(fromBase64Url(parts[0])))
    return typeof sub === 'string' && WALLET.test(sub) && typeof exp === 'number' && exp > now ? sub : undefined
  } catch {
    return undefined
  }
}
