import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { WalletAccount } from '@/features/wallet/data-access/use-wallet'
import { Linking } from 'react-native'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { Txt } from '@/features/ui/text'
import { useGetBalance } from '@/features/wallet/data-access/use-get-balance'
import { friendlyMessage, responseError } from '@/features/core/errors'

const FAUCET_URL = 'https://cmrxdpzztqbknnikohmw.supabase.co/functions/v1/faucet'

// Gives an empty devnet wallet its starting test SOL, once.
export function WalletFeatureFaucet({ account }: { account: WalletAccount }) {
  const { client, cluster } = useAppCluster()
  const balance = useGetBalance(account.address)
  const queryClient = useQueryClient()

  const funding = useQuery({
    enabled: cluster.id === 'solana:devnet' && balance.data?.value === 0n,
    queryFn: async () => {
      const response = await fetch(FAUCET_URL, {
        body: JSON.stringify({ address: account.address }),
        headers: { 'content-type': 'application/json' },
        method: 'POST',
      })
      if (!response.ok) {
        throw responseError(
          response.status,
          null,
          'Could not send test SOL. Tap to get some from faucet.solana.com.',
          'This phone has had its test SOL for today. Tap to get more from faucet.solana.com.',
        )
      }

      // The transfer is sent but not yet confirmed.
      for (let attempt = 0; attempt < 20; attempt++) {
        await new Promise((resolve) => setTimeout(resolve, 1500))
        const { value } = await client.rpc.getBalance(account.address, { commitment: 'confirmed' }).send()
        if (value > 0n) break
      }
      await queryClient.invalidateQueries({ queryKey: ['get-balance'] })
      return true
    },
    queryKey: ['faucet', cluster.url, account.address],
    retry: false,
    staleTime: Infinity,
  })

  if (balance.data?.value !== 0n) return null

  if (funding.isError) {
    return (
      <Txt
        accessibilityRole="link"
        onPress={() => void Linking.openURL('https://faucet.solana.com')}
        tone="warn"
        variant="small"
      >
        {friendlyMessage(funding.error, 'Could not send test SOL. Tap to get some from faucet.solana.com.')}
      </Txt>
    )
  }

  return funding.isFetching ? (
    <Txt tone="mint" variant="small">
      Sending you free test SOL…
    </Txt>
  ) : null
}
