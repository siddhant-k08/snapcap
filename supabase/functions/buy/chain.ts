// Everything that needs @solana/kit. Prebundled by `npm run build:buy`, since server-side bundling times out.
import { address, createKeyPairSignerFromBytes, createSolanaRpc } from '@solana/kit'

import { findAssociatedTokenPda, TOKEN_PROGRAM_ADDRESS } from '@solana-program/token'

import {
  buildBuyTransaction,
  buildSellTransaction,
  MINT_SIZE,
  mintAmount,
  mirrorMint,
  payoutLamports,
  type SellProblem,
  sellProblem,
} from './build.ts'
import { type Asset, type Prepared, type PreparedSell, PriceError, TradeError } from './handler.ts'

type Get = (path: string) => Promise<unknown>

export async function usdPrices(asset: Asset, get: Get) {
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

export async function createTrader({ get, rpcUrl, secretKey }: { get: Get; rpcUrl: string; secretKey: Uint8Array }) {
  const treasury = await createKeyPairSignerFromBytes(secretKey)
  const rpc = createSolanaRpc(rpcUrl)
  const mintRent = await rpc.getMinimumBalanceForRentExemption(BigInt(MINT_SIZE)).send()

  async function prepare(asset: Asset, buyer: string, lamports: bigint): Promise<Prepared> {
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

  async function prepareSell(asset: Asset, seller: string, amount: bigint): Promise<PreparedSell> {
    const owner = address(seller)
    const { mint } = await mirrorMint(treasury.address, asset.coinId ?? asset.solanaMint!)
    const [token] = await findAssociatedTokenPda({ mint, owner, tokenProgram: TOKEN_PROGRAM_ADDRESS })
    const [{ assetUsd, solUsd }, held, { value: treasuryLamports }, { value: lifetime }] = await Promise.all([
      usdPrices(asset, get),
      // No token account means nothing to sell.
      rpc
        .getTokenAccountBalance(token, { commitment: 'confirmed' })
        .send()
        .then(({ value }) => BigInt(value.amount))
        .catch(() => 0n),
      rpc.getBalance(treasury.address, { commitment: 'confirmed' }).send(),
      rpc.getLatestBlockhash({ commitment: 'confirmed' }).send(),
    ])

    const lamports = payoutLamports({ amount, assetUsd, solUsd })
    const problem = sellProblem({ amount, held, payout: lamports, treasury: treasuryLamports })
    if (problem) throw new TradeError(sellMessage(problem, asset.symbol, held))

    const transaction = await buildSellTransaction({
      amount,
      close: amount === held,
      lamports,
      lifetime,
      mint,
      seller: owner,
      treasury,
    })
    return { lamports, lastValidBlockHeight: lifetime.lastValidBlockHeight, mint, transaction }
  }

  return { prepare, prepareSell }
}

function sellMessage(problem: SellProblem, symbol: string, held: bigint) {
  switch (problem) {
    case 'not held':
      return `You don't hold any ${symbol} to sell.`
    case 'more than held':
      return `You only hold ${Number(held) / 1e9} ${symbol}.`
    case 'too large':
      return 'That sells for more than 0.25 SOL. Sell a smaller amount.'
    case 'too small':
      return "That's too small to sell. Try a larger amount."
    case 'treasury low':
      return 'Selling is paused for a moment while the market refills. Try again later.'
  }
}
