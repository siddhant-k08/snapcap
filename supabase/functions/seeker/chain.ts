import { getPrimarySkrDomain, getSkrDomains, resolveSkrDomain } from '@solana-mobile/skr-domain'
import { hasSeekerGenesisToken } from '@solana-mobile/skr-genesis-token'
import { address, createSolanaRpc } from '@solana/kit'

export function createChain(rpcUrl: string) {
  // Both live on mainnet, whatever cluster the rest of the app targets.
  const rpc = createSolanaRpc(rpcUrl)
  const lookup = async (wallet: string) => {
    const owner = address(wallet)
    // The chosen primary name wins. Otherwise an owned name, which a stranger could have sent, so the UI always
    // shows the short address beside it.
    const name = async () => (await getPrimarySkrDomain(rpc, owner)) ?? (await getSkrDomains(rpc, owner))[0] ?? null
    const [skr, sgt] = await Promise.all([name(), hasSeekerGenesisToken(rpc, owner)])
    return { sgt, skr }
  } // The owner is a fresh read every time: a name that moved must not keep resolving to its old owner.
  const resolve = async (name: string) => (await resolveSkrDomain(rpc, name))?.owner ?? null
  return { lookup, resolve }
}
