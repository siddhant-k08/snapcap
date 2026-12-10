import type { SignInPayload } from '@wallet-ui/react-native-kit'

import type { WalletSignIn } from '@/features/wallet/data-access/use-wallet'

import { FUNCTIONS_URL } from '@/features/market/data-access/cg-get'
import type { QueuedSpot } from '@/features/session/queue'
import { walletBytes } from '@/features/session/wallet-bytes'
import {
  addToQueue,
  clearSession,
  readQueue,
  readSession,
  saveSession,
  type Session,
  writeQueue,
} from '@/features/session/session-store'

class SessionExpired extends Error {}

/**
 * The network can drop for a moment as the app comes back from the wallet. A request that never reached the server
 * changed nothing there, so it is safe to send again.
 */
async function send(url: string, init: RequestInit) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fetch(url, init)
    } catch (error) {
      if (attempt >= 4) throw error
      await new Promise((resolve) => setTimeout(resolve, 1200))
    }
  }
}

async function call<T>(name: 'session' | 'spot', body: object): Promise<T> {
  const response = await send(`${FUNCTIONS_URL}/${name}`, {
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
    method: 'POST',
  })
  const result = await response.json().catch(() => ({}))
  if (response.status === 401) throw new SessionExpired(result.error ?? 'Session expired')
  if (!response.ok) throw new Error(result.error ?? `Request failed: ${response.status}`)
  return result as T
}

/**
 * Signs in with the wallet using a payload the server issued, then trades the signature for a session. Signing in
 * also connects the wallet, so this is the one approval a new user sees. If only the server check fails, the wallet
 * is still connected and spots wait in the queue.
 */
export async function signInAndVerify(signIn: (payload: SignInPayload) => Promise<WalletSignIn>) {
  const issued = await call<SignInPayload & { nonce: string }>('session', { action: 'nonce' })
  const output = await signIn(issued)
  const address = output.account.address
  try {
    const session = await call<Session>('session', {
      action: 'verify',
      address,
      nonce: issued.nonce,
      signature: Array.from(walletBytes(output.signature)),
      signedMessage: Array.from(walletBytes(output.signedMessage)),
    })
    saveSession(address, session)
    await postSpots(address)
    return true
  } catch (error) {
    console.warn('Could not verify the wallet', error)
    return false
  }
}

/** Keeps an active session alive. A session the server no longer accepts is dropped, so the app asks again. */
export async function renewSession(wallet: string) {
  const session = readSession(wallet)
  if (!session) return
  try {
    saveSession(wallet, await call<Session>('session', { action: 'renew', token: session.token }))
  } catch (error) {
    if (error instanceof SessionExpired) clearSession(wallet)
  }
}

/** Posts a new spot plus anything queued. Without a session, or if posting fails, the spots wait on the phone. */
export async function postSpots(wallet: string, spot?: QueuedSpot) {
  const queue = spot ? addToQueue(wallet, spot) : readQueue(wallet)
  const session = readSession(wallet)
  if (!session || !queue.length) return false
  try {
    const result = await call<Session & { inserted: number }>('spot', { spots: queue, token: session.token })
    saveSession(wallet, { expiresAt: result.expiresAt, token: result.token })
    writeQueue(wallet, [])
    return true
  } catch (error) {
    if (error instanceof SessionExpired) clearSession(wallet)
    return false
  }
}
