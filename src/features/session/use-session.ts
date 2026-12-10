import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'

import { renewSession, signInAndVerify } from '@/features/session/session-api'
import { readQueue, readSession, sessionVersion, subscribe } from '@/features/session/session-store'
import { useWallet } from '@/features/wallet/data-access/use-wallet'

const DAY_MS = 86_400_000
const TTL_MS = 30 * DAY_MS

/** Whether the connected wallet can post verified spots, and a way to fix it with one wallet approval. */
export function useSession() {
  const { account, signIn } = useWallet()
  const wallet = account?.address
  const version = useSyncExternalStore(subscribe, sessionVersion)
  // The store is read outside React, so the version has to be a dependency or the compiler caches stale values.
  const { queued, session } = useMemo(
    () => ({ queued: wallet ? readQueue(wallet).length : 0, session: wallet ? readSession(wallet) : undefined }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [wallet, version],
  )
  const [state, setState] = useState<{ error?: string; verifying: boolean }>({ verifying: false })

  // Rolling sessions: renew once a day while the app is used, so only a month of silence asks again.
  useEffect(() => {
    const current = wallet ? readSession(wallet) : undefined
    if (wallet && current && current.expiresAt - Date.now() < TTL_MS - DAY_MS) void renewSession(wallet)
  }, [wallet])

  async function verify() {
    setState({ verifying: true })
    try {
      const verified = await signInAndVerify(signIn)
      setState(
        verified ? { verifying: false } : { error: 'Could not verify your wallet. Try again.', verifying: false },
      )
    } catch (error) {
      const message = error instanceof Error ? error.message : ''
      setState({
        error: /cancel|declin|authorization request failed/i.test(message)
          ? 'Not approved in your wallet.'
          : message || 'Could not verify your wallet.',
        verifying: false,
      })
    }
  }

  return { ...state, queued, verified: !!session, verify, wallet }
}
