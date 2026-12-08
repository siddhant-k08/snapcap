// Everything that needs @solana/kit. Prebundled by `npm run build:buy`, since server-side bundling times out.
import { address, createKeyPairSignerFromBytes, createSolanaRpc } from '@solana/kit'

import { buildBuyTransaction, MINT_SIZE, mintAmount, mirrorMint } from './build.ts'
import { type Asset, type Prepared, PriceError } from './handler.ts'

type Get = (path: string) => Promise<unknown>

async function usdPrices(asset: Asset, get: Get) {
  const ids = asset.coinId ? `${asset.coinId},solana` : 'solana'
  const prices = (await get(`/simple/price?ids=${ids}&vs_currencies=usd`)) as Record<string, { usd?: number }>
  let assetUsd = asset.coinId ? prices[asset.coinId]?.usd : undefined

  if (assetUsd === undefined && asset.solanaMint) {
    const { data } = (await get(`/onchain/networks/solana/tokens/${asset.solanaMint}`)) as {
      data: { attributes: { price_usd?: string | null } }
    }
    assetUsd = data.attributes.price_usd ? Number(data.attributes.price_usd) : undefined
  }

  const solUsd = prices.solana?.usd
  if (!assetUsd || !solUsd) throw new PriceError(`No live price for ${asset.symbol}`)
  return { assetUsd, solUsd }
}

export async function createBuyer({ get, rpcUrl, secretKey }: { get: Get; rpcUrl: string; secretKey: Uint8Array }) {
  const treasury = await createKeyPairSignerFromBytes(secretKey)
  const rpc = createSolanaRpc(rpcUrl)
  const mintRent = await rpc.getMinimumBalanceForRentExemption(BigInt(MINT_SIZE)).send()

  return async function prepare(asset: Asset, buyer: string, lamports: bigint): Promise<Prepared> {
    const assetKey = asset.coinId ?? asset.solanaMint!
    const [{ assetUsd, solUsd }, { mint, seed }, { value: lifetime }] = await Promise.all([
      usdPrices(asset, get),
      mirrorMint(treasury.address, assetKey),
      rpc.getLatestBlockhash({ commitment: 'confirmed' }).send(),
    ])
    const { value: account } = await rpc.getAccountInfo(mint, { encoding: 'base64' }).send()
    const amount = mintAmount({ assetUsd, lamports, solUsd })

    const transaction = await buildBuyTransaction({
      amount,
      buyer: address(buyer),
      createMint: !account,
      lamports,
      lifetime,
      mint,
      mintRent,
      seed,
      treasury,
    })
    return { amount, assetUsd, lastValidBlockHeight: lifetime.lastValidBlockHeight, mint, transaction }
  }
}
