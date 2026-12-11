import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  AccountRole,
  address,
  type Blockhash,
  decompileTransactionMessage,
  generateKeyPairSigner,
  getAddressEncoder,
  getCompiledTransactionMessageDecoder,
  getTransactionDecoder,
  type Instruction,
} from '@solana/kit'
import { parseTransferSolInstruction, SYSTEM_PROGRAM_ADDRESS } from '@solana-program/system'
import {
  ASSOCIATED_TOKEN_PROGRAM_ADDRESS,
  findAssociatedTokenPda,
  parseMintToInstruction,
  parseTransferCheckedInstruction,
  TOKEN_PROGRAM_ADDRESS,
} from '@solana-program/token'

import {
  buildStakeTransaction,
  buildUnstakeTransaction,
  escrows,
  poolAccounts,
  STAKE_POOL_PROGRAM,
} from './build.ts'

const USER = address('BCB7THm5Vt3wcyVLwXAn6GRtwvjmUbUgLiiXFXeXeiAB')
const MINT = address('EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm')
const POOL = address('Jito4APyf642JPZPx3hGc6WWJ8zPKtRbRs4P815Awbb')
const RESERVE_ACCOUNT = address('So11111111111111111111111111111111111111112')
const POOL_MINT = address('J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn')
const FEE = address('DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263')
const LIFETIME = { blockhash: 'EETubP5AKHgjPAhzPAFcb8BAY1hMH639CWCFTqi3hq1k' as Blockhash, lastValidBlockHeight: 100n }
const ID = '0123456789abcdef01234567'

function poolData() {
  const data = new Uint8Array(611)
  data.set(getAddressEncoder().encode(RESERVE_ACCOUNT), 130)
  data.set(getAddressEncoder().encode(POOL_MINT), 162)
  data.set(getAddressEncoder().encode(FEE), 194)
  return data
}

function read(wire: string) {
  const transaction = getTransactionDecoder().decode(Buffer.from(wire, 'base64'))
  const message = decompileTransactionMessage(getCompiledTransactionMessageDecoder().decode(transaction.messageBytes))
  return { instructions: message.instructions as readonly Required<Instruction>[], message, transaction }
}

const amountOf = (data: Uint8Array) => new DataView(data.buffer, data.byteOffset).getBigUint64(1, true)

async function setup() {
  const treasury = await generateKeyPairSigner()
  const pool = await poolAccounts(POOL, poolData())
  const accounts = await escrows(treasury.address, ID)
  const [userToken] = await findAssociatedTokenPda({ mint: MINT, owner: USER, tokenProgram: TOKEN_PROGRAM_ADDRESS })
  return { accounts, pool, treasury, userToken }
}

test('reads the pool accounts and derives two stable escrows per position', async () => {
  const { accounts, pool, treasury } = await setup()
  assert.equal(pool.reserve, RESERVE_ACCOUNT)
  assert.equal(pool.mint, POOL_MINT)
  assert.equal(pool.feeAccount, FEE)
  assert.deepEqual(accounts, await escrows(treasury.address, ID))
  assert.notEqual(accounts.token.address, accounts.pool.address)
  assert.ok(accounts.token.seed.length <= 32 && accounts.pool.seed.length <= 32)
})

test('stakes in one transaction: tokens into escrow, treasury SOL into the pool', async () => {
  const { accounts, pool, treasury, userToken } = await setup()
  const wire = await buildStakeTransaction({
    amount: 5_000_000_000n,
    escrow: accounts,
    lamports: 10_000_000n,
    lifetime: LIFETIME,
    mint: MINT,
    pool,
    tokenRent: 2_000_000n,
    treasury,
    user: USER,
  })
  const { instructions, message, transaction } = read(wire)
  assert.deepEqual(
    instructions.map((i) => i.programAddress),
    [
      SYSTEM_PROGRAM_ADDRESS,
      TOKEN_PROGRAM_ADDRESS,
      SYSTEM_PROGRAM_ADDRESS,
      TOKEN_PROGRAM_ADDRESS,
      TOKEN_PROGRAM_ADDRESS,
      STAKE_POOL_PROGRAM,
    ],
  )
  const move = parseTransferCheckedInstruction(instructions[4] as Parameters<typeof parseTransferCheckedInstruction>[0])
  assert.equal(move.accounts.source.address, userToken)
  assert.equal(move.accounts.destination.address, accounts.token.address)
  assert.equal(move.data.amount, 5_000_000_000n)

  const deposit = instructions[5]
  assert.equal(deposit.data[0], 14)
  assert.equal(amountOf(deposit.data as Uint8Array), 10_000_000n)
  assert.equal(deposit.accounts[3].address, treasury.address)
  assert.equal(deposit.accounts[4].address, accounts.pool.address)

  assert.equal(message.feePayer.address, USER)
  assert.equal(transaction.signatures[USER], null)
  assert.ok(transaction.signatures[treasury.address])
})

async function unstake(reward: { lamports: bigint; tokens: bigint }) {
  const base = await setup()
  const wire = await buildUnstakeTransaction({
    amount: 5_000_000_000n,
    escrow: base.accounts,
    lifetime: LIFETIME,
    mint: MINT,
    pool: base.pool,
    poolTokens: 9_750_000n,
    reward,
    treasury: base.treasury,
    user: USER,
  })
  return { ...base, ...read(wire) }
}

test('unstakes in one transaction: tokens back, pool tokens redeemed to the treasury, escrows closed', async () => {
  const { accounts, instructions, transaction, treasury, userToken } = await unstake({ lamports: 0n, tokens: 0n })
  assert.deepEqual(
    instructions.map((i) => i.programAddress),
    [
      ASSOCIATED_TOKEN_PROGRAM_ADDRESS,
      TOKEN_PROGRAM_ADDRESS,
      TOKEN_PROGRAM_ADDRESS,
      STAKE_POOL_PROGRAM,
      TOKEN_PROGRAM_ADDRESS,
    ],
  )
  const back = parseTransferCheckedInstruction(instructions[1] as Parameters<typeof parseTransferCheckedInstruction>[0])
  assert.equal(back.accounts.source.address, accounts.token.address)
  assert.equal(back.accounts.destination.address, userToken)

  const withdraw = instructions[3]
  assert.equal(withdraw.data[0], 16)
  assert.equal(amountOf(withdraw.data as Uint8Array), 9_750_000n)
  assert.equal(withdraw.accounts[3].address, accounts.pool.address)
  assert.equal(withdraw.accounts[5].address, treasury.address)
  assert.equal(withdraw.accounts[5].role, AccountRole.WRITABLE_SIGNER)
  // The user must sign, so nobody else can unstake their position.
  assert.equal(transaction.signatures[USER], null)
})

test('adds the reward as minted tokens, or as SOL when there are none', async () => {
  const inTokens = await unstake({ lamports: 600n, tokens: 30_000n })
  const mint = parseMintToInstruction(inTokens.instructions[5] as Parameters<typeof parseMintToInstruction>[0])
  assert.equal(mint.accounts.token.address, inTokens.userToken)
  assert.equal(mint.data.amount, 30_000n)

  const inSol = await unstake({ lamports: 600n, tokens: 0n })
  const pay = parseTransferSolInstruction(inSol.instructions[5] as Parameters<typeof parseTransferSolInstruction>[0])
  assert.equal(pay.accounts.destination.address, USER)
  assert.equal(pay.data.amount, 600n)
})
