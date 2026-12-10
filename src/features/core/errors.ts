export const OFFLINE = "You're offline. Check your connection and try again."

/** An error whose message was written for people, safe to show as is. */
export class FriendlyError extends Error {}

export const EXPIRED = 'The trade expired before your wallet approved it. Try again.'

const NETWORK = /network request failed|failed to fetch|fetch failed|unable to resolve host|timed out/i
// A prepared trade is valid for about a minute; wallets report a late approval in their own words.
const STALE = /payloads invalid|blockhash not found|block height exceeded/i

/**
 * The message for a failed call to our backend. Rate limits get words a person can act on; anything else gets the
 * caller's fallback, never a status code.
 */
export function responseError(status: number, body: unknown, fallback: string, limited?: string) {
  if (status !== 429) return new FriendlyError(fallback)
  const reason = body && typeof body === 'object' && 'error' in body ? String(body.error) : ''
  if (limited) return new FriendlyError(limited)
  return new FriendlyError(
    reason === 'daily recognition limit reached'
      ? 'Photo recognition is resting until tomorrow. Pointing at a ticker, name or address still works.'
      : 'Too many requests. Wait a minute and try again.',
  )
}

/** What to show for any error: offline when the network dropped, our own words when we wrote them, else the fallback. */
export function friendlyMessage(error: unknown, fallback: string) {
  if (error instanceof Error && NETWORK.test(error.message)) return OFFLINE
  if (error instanceof Error && STALE.test(error.message)) return EXPIRED
  if (error instanceof FriendlyError) return error.message
  return fallback
}
