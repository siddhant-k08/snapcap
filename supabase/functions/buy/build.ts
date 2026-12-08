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
