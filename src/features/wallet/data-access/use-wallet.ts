import { SeekerConnect, type StoredAuthorization } from '@solana-mobile/seeker-connect-react-native'
import { type Address, getBase58Decoder, getBase64Encoder, getTransactionDecoder } from '@solana/kit'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { type SignInPayload, useMobileWallet } from '@wallet-ui/react-native-kit'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { APP_IDENTITY } from '@/features/core/identity'
import { activeWallet, offerSeeker, seekerAccount, seekerSignInOutput } from '@/features/wallet/seeker-adapter'

/** A connected wallet as the screens see it, whether it came through Mobile Wallet Adapter or Seeker Connect. */
export interface WalletAccount {
  address: Address
  label?: string
}

export interface WalletSignIn {
  account: { address: string }
  signature: Uint8Array
  signedMessage: Uint8Array
}

// Seeker Connect is configured once per chain before any other call.
let configured: { chain: string; ready: Promise<void> } | undefined
function ready(chain: string) {
  if (configured?.chain !== chain) {
    configured = { chain, ready: SeekerConnect.configure({ chain, identity: APP_IDENTITY }) }
  }
  return configured.ready
}

const authorizationKey = (chain: string) => ['seeker-authorization', chain]

/** Whether this phone is a certified Seeker, so the Seeker button is worth offering. Never launches anything. */
export function useSeekerOffered() {
  const { cluster } = useAppCluster()
  const availability = useQuery({
    queryFn: async () => {
      await ready(cluster.id)
      return SeekerConnect.walletAvailability()
    },
    queryKey: ['seeker-availability', cluster.id],
    // A build without the native module answers "not configured"; that simply means no Seeker button.
    retry: false,
    staleTime: Infinity,
  })
  return offerSeeker(availability.data)
}

/**
 * The one wallet hook the app uses. A held Seeker Connect authorization takes over; otherwise it is Mobile Wallet
 * Adapter exactly as before. Signing returns the same shapes either way, so callers never branch.
 */
export function useWallet() {
  const mwa = useMobileWallet()
  const { cluster } = useAppCluster()
  const queryClient = useQueryClient()
  const key = authorizationKey(cluster.id)

  const authorization = useQuery({
    queryFn: async (): Promise<StoredAuthorization | null> => {
      try {
        await ready(cluster.id)
        return await SeekerConnect.restore()
      } catch {
        return null
      }
    },
    queryKey: key,
    staleTime: Infinity,
  })
  const seeker = seekerAccount(authorization.data ?? null)
  const kind = activeWallet({ mwa: !!mwa.account, seeker: !!seeker })
  const account: WalletAccount | undefined =
    kind === 'seeker' && seeker ? { address: seeker.address as Address, label: seeker.label } : mwa.account

  /** Sign-In-With-Solana through Seeker Connect; connects in the same wallet launch. */
  async function signInWithSeeker(payload: SignInPayload): Promise<WalletSignIn> {
    await ready(cluster.id)
    const result = await SeekerConnect.signIn(payload as Parameters<typeof SeekerConnect.signIn>[0])
    queryClient.setQueryData(key, await SeekerConnect.restore())
    return seekerSignInOutput(result)
  }

  async function signIn(payload: SignInPayload): Promise<WalletSignIn> {
    return kind === 'seeker' ? signInWithSeeker(payload) : mwa.signIn(payload)
  }

  /** Signs and sends a base64 wire transaction from the backend; resolves its base58 signature. */
  async function signAndSend(wire: string, minContextSlot: bigint) {
    const bytes = getBase64Encoder().encode(wire)
    if (kind === 'seeker') {
      const [signature] = await SeekerConnect.signAndSendTransactions([new Uint8Array(bytes)], {
        minContextSlot: Number(minContextSlot),
      })
      return getBase58Decoder().decode(signature)
    }
    const transaction = getTransactionDecoder().decode(bytes)
    const sent = await mwa.signAndSendTransaction(
      transaction as Parameters<typeof mwa.signAndSendTransaction>[0],
      minContextSlot,
    )
    return getBase58Decoder().decode(Array.isArray(sent) ? sent[0] : sent)
  }

  async function disconnect() {
    if (kind === 'seeker') {
      await SeekerConnect.disconnect()
      queryClient.setQueryData(key, null)
      return
    }
    await mwa.disconnect()
  }

  return {
    account,
    chain: mwa.chain,
    client: mwa.client,
    // A plain MWA connect, for screens that only offer one when no wallet is connected.
    connect: mwa.connect,
    disconnect,
    kind,
    signAndSend,
    signIn,
    signInWithSeeker,
  }
}
