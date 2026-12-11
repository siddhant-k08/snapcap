// Everything that needs @solana/kit. Prebundled by `npm run build:stake`, since server-side bundling times out.
import { type Address, address, createKeyPairSignerFromBytes, createSolanaRpc } from '@solana/kit'
import { findAssociatedTokenPda, TOKEN_PROGRAM_ADDRESS } from '@solana-program/token'

import { mirrorMint, payoutLamports } from '../buy/build.ts'
import { usdPrices } from '../buy/chain.ts'
import { type Asset, TradeError } from '../buy/handler.ts'
import {
  buildStakeTransaction,
  buildUnstakeTransaction,
  escrows,
  JITO_POOL,
  poolAccounts,
  TOKEN_ACCOUNT_SIZE,
} from './build.ts'
import { type PositionRow, type PreparedStake, type PreparedUnstake } from './handler.ts'
import { decodePool, nextRewardHours, reward, type StakeProblem, stakeProblem } from './rules.ts'

type Get = (path: string) => Promise<unknown>

const fromBase64 = (text: string) => Uint8Array.from(atob(text), (char) => char.charCodeAt(0))
/** The amount sits after the mint and the owner in a token account. */
const tokenAmount = (data: Uint8Array) => new DataView(data.buffer, data.byteOffset).getBigUint64(64, true)

const assetOf = (row: PositionRow): Asset => ({
  coinId: row.coin_id ?? undefined,
  name: row.name,
  solanaMint: row.solana_mint ?? undefined,
  symbol: row.symbol,
})

export async function createStaker({ get, rpcUrl, secretKey }: { get: Get; rpcUrl: string; secretKey: Uint8Array }) {
  const treasury = await createKeyPairSignerFromBytes(secretKey)
  const rpc = createSolanaRpc(rpcUrl)
  const tokenRent = await rpc.getMinimumBalanceForRentExemption(BigInt(TOKEN_ACCOUNT_SIZE)).send()

  /** Token accounts by address, `undefined` where there is none. The RPC takes at most 100 per call. */
  async function amounts(accounts: Address[]) {
    const found: (bigint | undefined)[] = []
    for (let start = 0; start < accounts.length; start += 100) {
      const { value } = await rpc
        .getMultipleAccounts(accounts.slice(start, start + 100), { commitment: 'confirmed', encoding: 'base64' })
        .send()
      for (const account of value) found.push(account ? tokenAmount(fromBase64(account.data[0])) : undefined)
    }
    return found
  }

  async function readPool() {
    const { value } = await rpc.getAccountInfo(JITO_POOL, { commitment: 'confirmed', encoding: 'base64' }).send()
    if (!value) throw new Error('stake pool account missing')
    const data = fromBase64(value.data[0])
    return { accounts: await poolAccounts(JITO_POOL, data), state: decodePool(data) }
  }

  /** The pool refuses deposits and withdrawals until someone has updated it for the current epoch. */
  async function currentPool() {
    const [pool, { epoch }] = await Promise.all([readPool(), rpc.getEpochInfo({ commitment: 'confirmed' }).send()])
    if (pool.state.lastUpdateEpoch < epoch) {
      throw new TradeError('The staking pool is updating for the new epoch. Try again in a few minutes.')
    }
    return pool
  }

  const blockhash = async () => (await rpc.getLatestBlockhash({ commitment: 'confirmed' }).send()).value

  async function prepareStake(asset: Asset, wallet: string, amount: bigint): Promise<PreparedStake> {
    const user = address(wallet)
    const { mint } = await mirrorMint(treasury.address, asset.coinId ?? asset.solanaMint!)
    const [userToken] = await findAssociatedTokenPda({ mint, owner: user, tokenProgram: TOKEN_PROGRAM_ADDRESS })
    const [prices, [held = 0n], pool, { value: treasuryLamports }, lifetime] = await Promise.all([
      usdPrices(asset, get),
      amounts([userToken]),
      currentPool(),
      rpc.getBalance(treasury.address, { commitment: 'confirmed' }).send(),
      blockhash(),
    ])

    const lamports = payoutLamports({ amount, ...prices })
    const problem = stakeProblem({ amount, held, lamports, treasury: treasuryLamports })
    if (problem) throw new TradeError(stakeMessage(problem, asset.symbol, held))

    const id = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('')
    const transaction = await buildStakeTransaction({
      amount,
      escrow: await escrows(treasury.address, id),
      lamports,
      lifetime,
      mint,
      pool: pool.accounts,
      tokenRent,
      treasury,
      user,
    })
    return {
      lastValidBlockHeight: lifetime.lastValidBlockHeight,
      row: {
        coin_id: asset.coinId ?? null,
        id,
        lamports: String(lamports),
        mint,
        name: asset.name,
        solana_mint: asset.solanaMint ?? null,
        symbol: asset.symbol,
        wallet,
      },
      transaction,
    }
  }

  async function prepareUnstake(row: PositionRow): Promise<PreparedUnstake> {
    const escrow = await escrows(treasury.address, row.id)
    const [[amount, poolTokens], pool, lifetime, prices] = await Promise.all([
      amounts([escrow.token.address, escrow.pool.address]),
      currentPool(),
      blockhash(),
      // A missing price must never hold the user's tokens: the reward is then paid in SOL.
      usdPrices(assetOf(row), get).catch(() => undefined),
    ])
    if (amount === undefined || poolTokens === undefined) throw new TradeError('That position is already unstaked.')

    const earned = reward({ pool: pool.state, poolTokens, prices, staked: BigInt(row.lamports) })
    const mint = address(row.mint)
    const transaction = await buildUnstakeTransaction({
      amount,
      escrow,
      lifetime,
      mint,
      pool: pool.accounts,
      poolTokens,
      reward: earned,
      treasury,
      user: address(row.wallet),
    })
    return {
      amount,
      lastValidBlockHeight: lifetime.lastValidBlockHeight,
      mint: row.mint,
      rewardLamports: earned.lamports,
      rewardTokens: earned.tokens,
      transaction,
    }
  }

  async function describe(rows: PositionRow[]) {
    const [pool, epoch, [sample]] = await Promise.all([
      readPool(),
      rpc.getEpochInfo({ commitment: 'confirmed' }).send(),
      rpc.getRecentPerformanceSamples(1).send(),
    ])
    const next = nextRewardHours({
      slotIndex: Number(epoch.slotIndex),
      slotSeconds: sample ? sample.samplePeriodSecs / Number(sample.numSlots) : 0.4,
      slotsInEpoch: Number(epoch.slotsInEpoch),
    })

    const accounts = await Promise.all(rows.map((row) => escrows(treasury.address, row.id)))
    const found = await amounts(accounts.flatMap((a) => [a.token.address, a.pool.address]))
    const live = rows.flatMap((row, index) => {
      const amount = found[index * 2]
      const poolTokens = found[index * 2 + 1]
      // Not on chain: the stake was never signed, or it has been unstaked.
      return amount === undefined || poolTokens === undefined ? [] : [{ amount, poolTokens, row }]
    })

    const positions = await Promise.all(
      live.map(async ({ amount, poolTokens, row }) => {
        const prices = await usdPrices(assetOf(row), get).catch(() => undefined)
        const earned = reward({ pool: pool.state, poolTokens, prices, staked: BigInt(row.lamports) })
        return {
          amount: String(amount),
          coinId: row.coin_id,
          earnedLamports: String(earned.lamports),
          earnedTokens: String(earned.tokens),
          id: row.id,
          lamports: row.lamports,
          mint: row.mint,
          name: row.name,
          solanaMint: row.solana_mint,
          symbol: row.symbol,
        }
      }),
    )
    return { nextRewardHours: next, positions }
  }

  return { describe, prepareStake, prepareUnstake }
}

function stakeMessage(problem: StakeProblem, symbol: string, held: bigint) {
  switch (problem) {
    case 'not held':
      return `You don't hold any ${symbol} to stake.`
    case 'more than held':
      return `You only hold ${Number(held) / 1e9} ${symbol}.`
    case 'too large':
      return 'That is worth more than 0.25 SOL. Stake a smaller amount.'
    case 'too small':
      return "That's worth less than 0.001 SOL. Stake a larger amount."
    case 'treasury low':
      return 'Staking is paused for a moment while the market refills. Try again later.'
  }
}
