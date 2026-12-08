import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { Account } from '@wallet-ui/react-native-kit'
import { Linking, Text } from 'react-native'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { useGetBalance } from '@/features/wallet/data-access/use-get-balance'

const FAUCET_URL = 'https://cmrxdpzztqbknnikohmw.supabase.co/functions/v1/faucet'

// Gives an empty devnet wallet its starting test SOL, once.
export function WalletFeatureFaucet({ account }: { account: Account }) {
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
      if (!response.ok) throw new Error(`Faucet request failed: ${response.status}`)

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
      <Text
        accessibilityRole="link"
        className="text-center text-base text-neutral-600 dark:text-neutral-400"
        onPress={() => void Linking.openURL('https://faucet.solana.com')}
      >
        Could not send test SOL. Tap to get some from faucet.solana.com.
      </Text>
    )
  }

  return funding.isFetching ? (
    <Text className="text-center text-base text-neutral-600 dark:text-neutral-400">Sending you test SOL…</Text>
  ) : null
}
