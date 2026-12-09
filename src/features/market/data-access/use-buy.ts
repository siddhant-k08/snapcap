import {
  assertIsSignature,
  getBase58Decoder,
  getBase64Encoder,
  getTransactionDecoder,
  type GetBlockHeightApi,
  type GetSignatureStatusesApi,
  type Rpc,
} from '@solana/kit'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useMobileWallet } from '@wallet-ui/react-native-kit'

import { FUNCTIONS_URL } from '@/features/market/data-access/cg-get'
import type { Candidate } from '@/features/market/resolve'
import { FriendlyError, responseError } from '@/features/core/errors'

export interface Bought {
  amount: number
  signature: string
}

async function confirmSignature(
  rpc: Rpc<GetBlockHeightApi & GetSignatureStatusesApi>,
  signature: string,
  lastValidBlockHeight: bigint,
) {
  assertIsSignature(signature)
  let expired = false
  let networkErrors = 0
  for (;;) {
    try {
      const {
        value: [status],
      } = await rpc.getSignatureStatuses([signature]).send()
      // A transaction that landed and failed still has a confirmation status, so check the error first.
      if (status?.err) throw new ChainError('The purchase failed on chain.')
      if (status?.confirmationStatus === 'confirmed' || status?.confirmationStatus === 'finalized') return
      if (expired) throw new ChainError('The purchase expired before it was confirmed. Try again.')
      expired = (await rpc.getBlockHeight({ commitment: 'confirmed' }).send()) > lastValidBlockHeight
    } catch (error) {
      // Network calls can fail for a moment as the app returns from the wallet; keep polling through that.
      if (error instanceof ChainError || ++networkErrors > 10) throw error
    }
    await new Promise((resolve) => setTimeout(resolve, 1000))
  }
}

class ChainError extends Error {}

// Covers the SOL sent plus a new token account's rent and fees.
const BUY_OVERHEAD_LAMPORTS = 3_000_000n

/** Buys a devnet mirror of the asset at its live price: the backend signs as mint authority, the wallet pays. */
export function useBuy(asset: Candidate) {
  const { account, client, signAndSendTransaction } = useMobileWallet()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (lamports: bigint): Promise<Bought> => {
      if (!account) throw new FriendlyError('Sign in on the Wallet tab to buy.')

      // The wallet reports a short balance only as an invalid payload, so check first.
      const { value: balance } = await client.rpc.getBalance(account.address, { commitment: 'confirmed' }).send()
      if (balance < lamports + BUY_OVERHEAD_LAMPORTS) {
        throw new FriendlyError(
          `Not enough devnet SOL. You need about ${Number(lamports + BUY_OVERHEAD_LAMPORTS) / 1e9} SOL.`,
        )
      }

      const response = await fetch(`${FUNCTIONS_URL}/buy`, {
        body: JSON.stringify({
          asset: { coinId: asset.coinId, name: asset.name, solanaMint: asset.solanaMint, symbol: asset.symbol },
          buyer: account.address,
          lamports: String(lamports),
        }),
        headers: { 'content-type': 'application/json' },
        method: 'POST',
      })
      const body = await response.json().catch(() => ({}))
      if (!response.ok) throw responseError(response.status, body, body.error ?? 'Could not prepare the purchase.')

      const transaction = getTransactionDecoder().decode(getBase64Encoder().encode(body.transaction))
      const slot = await client.rpc.getSlot({ commitment: 'confirmed' }).send()
      const sent = await signAndSendTransaction(transaction as Parameters<typeof signAndSendTransaction>[0], slot)
      const signature = getBase58Decoder().decode(Array.isArray(sent) ? sent[0] : sent)

      await confirmSignature(client.rpc, signature, BigInt(body.lastValidBlockHeight))
      return { amount: Number(body.amount) / 10 ** body.decimals, signature }
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['get-balance'] }),
        queryClient.invalidateQueries({ queryKey: ['holdings'] }),
      ]),
  })
}
