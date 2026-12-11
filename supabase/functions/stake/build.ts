// The stake and unstake transactions. Both are one atomic transaction that the user pays for and signs; the
// treasury signs here for the escrows (which it owns) and for the SOL it fronts to the stake pool.
import {
  AccountRole,
  type Address,
  address,
  appendTransactionMessageInstructions,
  type Blockhash,
  createAddressWithSeed,
  createNoopSigner,
  createTransactionMessage,
  getAddressDecoder,
  getAddressEncoder,
  getBase64EncodedWireTransaction,
  getProgramDerivedAddress,
  type Instruction,
  partiallySignTransactionMessageWithSigners,
  pipe,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  type TransactionSigner,
} from '@solana/kit'
import {
  getCreateAccountWithSeedInstruction,
  getTransferSolInstruction,
  SYSTEM_PROGRAM_ADDRESS,
} from '@solana-program/system'
import {
  findAssociatedTokenPda,
  getCloseAccountInstruction,
  getCreateAssociatedTokenIdempotentInstruction,
  getInitializeAccount3Instruction,
  getMintToInstruction,
  getTokenSize,
  getTransferCheckedInstruction,
  TOKEN_PROGRAM_ADDRESS,
} from '@solana-program/token'

import { DECIMALS } from '../buy/build.ts'

export const STAKE_POOL_PROGRAM = address('SPoo1Ku8WFXoNDMHPsrGSTSG1Y47rzgn41SLUNakuHy')
/** Jito's devnet stake pool (JitoSOL). Someone else runs it, and its stake earns real devnet inflation. */
export const JITO_POOL = address('Jito4APyf642JPZPx3hGc6WWJ8zPKtRbRs4P815Awbb')
export const TOKEN_ACCOUNT_SIZE = getTokenSize()

const STAKE_PROGRAM = address('Stake11111111111111111111111111111111111111')
const CLOCK = address('SysvarC1ock11111111111111111111111111111111')
const STAKE_HISTORY = address('SysvarStakeHistory1111111111111111111111111')

type Lifetime = { blockhash: Blockhash; lastValidBlockHeight: bigint }

/** The accounts a deposit or withdrawal needs, read from the stake pool account itself. */
export async function poolAccounts(pool: Address, data: Uint8Array) {
  const at = (offset: number) => getAddressDecoder().decode(data.slice(offset, offset + 32))
  const [withdrawAuthority] = await getProgramDerivedAddress({
    programAddress: STAKE_POOL_PROGRAM,
    seeds: [getAddressEncoder().encode(pool), 'withdraw'],
  })
  return { address: pool, feeAccount: at(194), mint: at(162), reserve: at(130), withdrawAuthority }
}

export type PoolAccounts = Awaited<ReturnType<typeof poolAccounts>>

/** A position's two token accounts, derived from the treasury and the position id: the user's tokens, and JitoSOL. */
export async function escrows(treasury: Address, id: string) {
  const derive = async (seed: string) => ({
    address: await createAddressWithSeed({ baseAddress: treasury, programAddress: TOKEN_PROGRAM_ADDRESS, seed }),
    seed,
  })
  return { pool: await derive(`${id}p`), token: await derive(`${id}m`) }
}

export type Escrows = Awaited<ReturnType<typeof escrows>>

const writable = (account: Address) => ({ address: account, role: AccountRole.WRITABLE })
const readonly = (account: Address) => ({ address: account, role: AccountRole.READONLY })
const signing = (signer: TransactionSigner, role: AccountRole.READONLY_SIGNER | AccountRole.WRITABLE_SIGNER) => ({
  address: signer.address,
  role,
  signer,
})

/** The two stake pool instructions take a one-byte tag and a u64 amount. */
function amountData(tag: number, amount: bigint) {
  const data = new Uint8Array(9)
  data[0] = tag
  new DataView(data.buffer).setBigUint64(1, amount, true)
  return data
}

async function send(user: Address, lifetime: Lifetime, instructions: Instruction[]) {
  const message = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayerSigner(createNoopSigner(user), m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(lifetime, m),
    (m) => appendTransactionMessageInstructions(instructions, m),
  )
  return getBase64EncodedWireTransaction(await partiallySignTransactionMessageWithSigners(message))
}

export async function buildStakeTransaction({
  amount,
  escrow,
  lamports,
  lifetime,
  mint,
  pool,
  tokenRent,
  treasury,
  user,
}: {
  amount: bigint
  escrow: Escrows
  lamports: bigint
  lifetime: Lifetime
  mint: Address
  pool: PoolAccounts
  tokenRent: bigint
  treasury: TransactionSigner
  user: Address
}): Promise<string> {
  const [userToken] = await findAssociatedTokenPda({ mint, owner: user, tokenProgram: TOKEN_PROGRAM_ADDRESS })
  const open = (account: Escrows['token'], accountMint: Address): Instruction[] => [
    getCreateAccountWithSeedInstruction({
      amount: tokenRent,
      base: treasury.address,
      baseAccount: treasury,
      newAccount: account.address,
      payer: treasury,
      programAddress: TOKEN_PROGRAM_ADDRESS,
      seed: account.seed,
      space: TOKEN_ACCOUNT_SIZE,
    }),
    getInitializeAccount3Instruction({ account: account.address, mint: accountMint, owner: treasury.address }),
  ]
  const deposit: Instruction = {
    accounts: [
      writable(pool.address),
      readonly(pool.withdrawAuthority),
      writable(pool.reserve),
      signing(treasury, AccountRole.WRITABLE_SIGNER),
      writable(escrow.pool.address),
      writable(pool.feeAccount),
      writable(escrow.pool.address), // referrer: none, so the destination itself
      writable(pool.mint),
      readonly(SYSTEM_PROGRAM_ADDRESS),
      readonly(TOKEN_PROGRAM_ADDRESS),
    ],
    data: amountData(14, lamports), // DepositSol
    programAddress: STAKE_POOL_PROGRAM,
  }

  return send(user, lifetime, [
    ...open(escrow.token, mint),
    ...open(escrow.pool, pool.mint),
    getTransferCheckedInstruction({
      amount,
      authority: createNoopSigner(user),
      decimals: DECIMALS,
      destination: escrow.token.address,
      mint,
      source: userToken,
    }),
    deposit,
  ])
}

export async function buildUnstakeTransaction({
  amount,
  escrow,
  lifetime,
  mint,
  pool,
  poolTokens,
  reward,
  treasury,
  user,
}: {
  amount: bigint
  escrow: Escrows
  lifetime: Lifetime
  mint: Address
  pool: PoolAccounts
  poolTokens: bigint
  reward: { lamports: bigint; tokens: bigint }
  treasury: TransactionSigner
  user: Address
}): Promise<string> {
  const userSigner = createNoopSigner(user)
  const [userToken] = await findAssociatedTokenPda({ mint, owner: user, tokenProgram: TOKEN_PROGRAM_ADDRESS })
  const close = (account: Address) =>
    getCloseAccountInstruction({ account, destination: treasury.address, owner: treasury })
  const withdraw: Instruction = {
    accounts: [
      writable(pool.address),
      readonly(pool.withdrawAuthority),
      signing(treasury, AccountRole.READONLY_SIGNER), // owner of the pool tokens
      writable(escrow.pool.address),
      writable(pool.reserve),
      signing(treasury, AccountRole.WRITABLE_SIGNER), // the SOL goes back to the treasury
      writable(pool.feeAccount),
      writable(pool.mint),
      readonly(CLOCK),
      readonly(STAKE_HISTORY),
      readonly(STAKE_PROGRAM),
      readonly(TOKEN_PROGRAM_ADDRESS),
    ],
    data: amountData(16, poolTokens), // WithdrawSol
    programAddress: STAKE_POOL_PROGRAM,
  }

  const paid: Instruction[] =
    reward.tokens > 0n
      ? [getMintToInstruction({ amount: reward.tokens, mint, mintAuthority: treasury, token: userToken })]
      : reward.lamports > 0n
        ? [getTransferSolInstruction({ amount: reward.lamports, destination: user, source: treasury })]
        : []

  return send(user, lifetime, [
    getCreateAssociatedTokenIdempotentInstruction({ ata: userToken, mint, owner: user, payer: userSigner }),
    getTransferCheckedInstruction({
      amount,
      authority: treasury,
      decimals: DECIMALS,
      destination: userToken,
      mint,
      source: escrow.token.address,
    }),
    close(escrow.token.address),
    withdraw,
    close(escrow.pool.address),
    ...paid,
  ])
}
