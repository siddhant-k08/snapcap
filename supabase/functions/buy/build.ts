import {
  type Address,
  appendTransactionMessageInstructions,
  type Blockhash,
  createAddressWithSeed,
  createNoopSigner,
  createTransactionMessage,
  getBase64EncodedWireTransaction,
  type Instruction,
  partiallySignTransactionMessageWithSigners,
  pipe,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  type TransactionSigner,
} from '@solana/kit'
import { getCreateAccountWithSeedInstruction, getTransferSolInstruction } from '@solana-program/system'
import {
  findAssociatedTokenPda,
  getBurnCheckedInstruction,
  getCloseAccountInstruction,
  getCreateAssociatedTokenIdempotentInstruction,
  getInitializeMint2Instruction,
  getMintSize,
  getMintToInstruction,
  TOKEN_PROGRAM_ADDRESS,
} from '@solana-program/token'

/** Same as SOL, so the minted amount in base units is simply lamports times the price ratio. */
export const DECIMALS = 9
export const MINT_SIZE = getMintSize()
const U64_MAX = 2n ** 64n - 1n

export function mintAmount({ assetUsd, lamports, solUsd }: { assetUsd: number; lamports: bigint; solUsd: number }) {
  if (!(assetUsd > 0) || !(solUsd > 0)) throw new Error('missing price')
  const amount = BigInt(Math.round((Number(lamports) * solUsd) / assetUsd))
  if (amount <= 0n || amount > U64_MAX) throw new Error('price out of range')
  return amount
}

/** What selling `amount` base units pays in lamports: the inverse of mintAmount, at the same live prices. */
export function payoutLamports({ amount, assetUsd, solUsd }: { amount: bigint; assetUsd: number; solUsd: number }) {
  if (!(assetUsd > 0) || !(solUsd > 0)) throw new Error('missing price')
  return BigInt(Math.round((Number(amount) * assetUsd) / solUsd))
}

/** Largest payout per sell (0.25 SOL), smallest worth a transaction (0.0001 SOL), and what the treasury keeps. */
export const MAX_PAYOUT = 250_000_000n
export const MIN_PAYOUT = 100_000n
export const RESERVE = 500_000_000n

export type SellProblem = 'more than held' | 'not held' | 'too large' | 'too small' | 'treasury low'

/** Why a sell cannot go ahead, or undefined when it can. */
export function sellProblem({
  amount,
  held,
  payout,
  treasury,
}: {
  amount: bigint
  held: bigint
  payout: bigint
  treasury: bigint
}): SellProblem | undefined {
  if (held <= 0n) return 'not held'
  if (amount > held) return 'more than held'
  if (payout > MAX_PAYOUT) return 'too large'
  if (payout < MIN_PAYOUT) return 'too small'
  if (treasury - payout < RESERVE) return 'treasury low'
  return undefined
}

/** A mint address derived from the treasury and the asset, so no keypair or lookup table is needed. */
export async function mirrorMint(treasury: Address, assetKey: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(assetKey))
  const seed = Array.from(new Uint8Array(digest).slice(0, 16), (b) => b.toString(16).padStart(2, '0')).join('')
  const mint = await createAddressWithSeed({ baseAddress: treasury, programAddress: TOKEN_PROGRAM_ADDRESS, seed })
  return { mint, seed }
}

export interface BuyInput {
  amount: bigint
  buyer: Address
  /** True the first time anyone buys this asset. */
  createMint: boolean
  lamports: bigint
  lifetime: { blockhash: Blockhash; lastValidBlockHeight: bigint }
  mint: Address
  mintRent: bigint
  seed: string
  treasury: TransactionSigner
}

/**
 * One atomic transaction: the buyer pays SOL to the treasury and receives freshly minted mirror tokens.
 * The treasury signs here as mint authority; the buyer's wallet adds the last signature and pays the fee.
 */
export async function buildBuyTransaction(input: BuyInput): Promise<string> {
  const { amount, buyer, createMint, lamports, lifetime, mint, mintRent, seed, treasury } = input
  const buyerSigner = createNoopSigner(buyer)
  const [token] = await findAssociatedTokenPda({ mint, owner: buyer, tokenProgram: TOKEN_PROGRAM_ADDRESS })

  const setup: Instruction[] = createMint
    ? [
        getCreateAccountWithSeedInstruction({
          amount: mintRent,
          base: treasury.address,
          baseAccount: treasury,
          newAccount: mint,
          payer: treasury,
          programAddress: TOKEN_PROGRAM_ADDRESS,
          seed,
          space: MINT_SIZE,
        }),
        getInitializeMint2Instruction({ decimals: DECIMALS, mint, mintAuthority: treasury.address }),
      ]
    : []

  const message = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayerSigner(buyerSigner, m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(lifetime, m),
    (m) =>
      appendTransactionMessageInstructions(
        [
          ...setup,
          getCreateAssociatedTokenIdempotentInstruction({ ata: token, mint, owner: buyer, payer: buyerSigner }),
          getTransferSolInstruction({ amount: lamports, destination: treasury.address, source: buyerSigner }),
          getMintToInstruction({ amount, mint, mintAuthority: treasury, token }),
        ],
        m,
      ),
  )

  return getBase64EncodedWireTransaction(await partiallySignTransactionMessageWithSigners(message))
}

export interface SellInput {
  amount: bigint
  /** The sale empties the account, so close it and give its rent back to the seller. */
  close: boolean
  lamports: bigint
  lifetime: { blockhash: Blockhash; lastValidBlockHeight: bigint }
  mint: Address
  seller: Address
  treasury: TransactionSigner
}

/**
 * One atomic transaction: the seller burns their mirror tokens and the treasury pays them SOL. The treasury signs
 * here for its payment; the seller's wallet signs the burn and pays the fee. Either both happen or neither does.
 */
export async function buildSellTransaction(input: SellInput): Promise<string> {
  const { amount, close, lamports, lifetime, mint, seller, treasury } = input
  const sellerSigner = createNoopSigner(seller)
  const [token] = await findAssociatedTokenPda({ mint, owner: seller, tokenProgram: TOKEN_PROGRAM_ADDRESS })

  const message = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayerSigner(sellerSigner, m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(lifetime, m),
    (m) =>
      appendTransactionMessageInstructions(
        [
          getBurnCheckedInstruction({ account: token, amount, authority: sellerSigner, decimals: DECIMALS, mint }),
          getTransferSolInstruction({ amount: lamports, destination: seller, source: treasury }),
          ...(close ? [getCloseAccountInstruction({ account: token, destination: seller, owner: sellerSigner })] : []),
        ],
        m,
      ),
  )

  return getBase64EncodedWireTransaction(await partiallySignTransactionMessageWithSigners(message))
}
