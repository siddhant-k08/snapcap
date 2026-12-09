import type { PropsWithChildren } from 'react'
import { useState } from 'react'
import { View } from 'react-native'

import { Button } from '@/features/ui/button'
import { Txt } from '@/features/ui/text'
import { formatError } from '@/features/wallet/util/format-error'

function isWalletConnectionCanceled(error: unknown) {
  const code = error !== null && typeof error === 'object' && 'code' in error ? String(error.code) : ''
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : ''

  return (
    code === 'ERROR_ASSOCIATION_CANCELLED' ||
    code === 'Session not established: Local association cancelled by user' ||
    message.includes('CancellationException') ||
    message.includes('Local association cancelled by user') ||
    // Declining in the wallet comes back as a failed authorization (MWA error -1), not a cancel.
    code === 'ERROR_AUTHORIZATION_FAILED' ||
    /authorization request failed|declined/i.test(message)
  )
}

/** Connects a wallet and keeps the whole story on the button: waiting, cancelled and failed all read in place. */
export function WalletUiConnectButton({
  children = 'Connect wallet',
  connect,
  size = 'lg',
}: PropsWithChildren<{ connect: () => Promise<unknown>; size?: 'lg' | 'md' }>) {
  const [state, setState] = useState<{ kind: 'cancelled' | 'failed' | 'idle' | 'waiting'; message?: string }>({
    kind: 'idle',
  })

  async function handleConnect() {
    setState({ kind: 'waiting' })
    try {
      await connect()
      setState({ kind: 'idle' })
    } catch (error) {
      setState(
        isWalletConnectionCanceled(error) ? { kind: 'cancelled' } : { kind: 'failed', message: formatError(error) },
      )
    }
  }

  const retry = state.kind === 'cancelled' || state.kind === 'failed'

  return (
    <View style={{ gap: 12 }}>
      <Button
        busy={state.kind === 'waiting'}
        label={state.kind === 'waiting' ? 'Approve in your wallet…' : retry ? 'Try again' : String(children)}
        onPress={() => void handleConnect()}
        size={size}
      />
      {state.kind === 'cancelled' ? (
        <Txt style={{ textAlign: 'center' }} tone="muted" variant="small">
          Not approved in your wallet, so nothing was connected.
        </Txt>
      ) : null}
      {state.kind === 'failed' ? (
        <Txt style={{ textAlign: 'center' }} tone="loss" variant="small">
          {`Could not connect your wallet. ${state.message || 'Check that a Solana wallet is installed.'}`}
        </Txt>
      ) : null}
    </View>
  )
}
