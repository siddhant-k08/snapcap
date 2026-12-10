import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  address,
  type Blockhash,
  decompileTransactionMessage,
  generateKeyPairSigner,
  getCompiledTransactionMessageDecoder,
  getTransactionDecoder,
  type Instruction,
} from '@solana/kit'
import { parseTransferSolInstruction, SYSTEM_PROGRAM_ADDRESS } from '@solana-program/system'
import {
  ASSOCIATED_TOKEN_PROGRAM_ADDRESS,
  findAssociatedTokenPda,
  parseBurnCheckedInstruction,
  parseCloseAccountInstruction,
  parseMintToInstruction,
  TOKEN_PROGRAM_ADDRESS,
} from '@solana-program/token'

import {
  buildBuyTransaction,
  buildSellTransaction,
  DECIMALS,
  MAX_PAYOUT,
  MIN_PAYOUT,
  mintAmount,
  mirrorMint,
  payoutLamports,
  RESERVE,
  sellProblem,
} from './build.ts'

const BUYER = address('BCB7THm5Vt3wcyVLwXAn6GRtwvjmUbUgLiiXFXeXeiAB')
const LIFETIME = { blockhash: 'EETubP5AKHgjPAhzPAFcb8BAY1hMH639CWCFTqi3hq1k' as Blockhash, lastValidBlockHeight: 100n }

test('mints the SOL value in the asset, at its USD price', () => {
  // 0.01 SOL at $61 is $0.61, which buys 5.0 tokens at $0.122.
  assert.equal(mintAmount({ assetUsd: 0.122, lamports: 10_000_000n, solUsd: 61 }), 5_000_000_000n)
  // Expensive assets still get a precise fraction.
  // $0.61 / $3,743.29 = 0.00016295825 tokens, rounded to the nearest base unit.
  assert.equal(mintAmount({ assetUsd: 3_743.29, lamports: 10_000_000n, solUsd: 61 }), 162_958n)
  assert.equal(DECIMALS, 9)
})

test('refuses prices it cannot use', () => {
  for (const [assetUsd, solUsd] of [
    [0, 61],
    [Number.NaN, 61],
    [1, 0],
    [1e-12, 1e9],
  ]) {
    assert.throws(() => mintAmount({ assetUsd, lamports: 10_000_000n, solUsd }), String([assetUsd, solUsd]))
  }
})

test('derives one stable mirror mint per asset', async () => {
  const treasury = await generateKeyPairSigner()
  const a = await mirrorMint(treasury.address, 'dogwifcoin')
  assert.deepEqual(a, await mirrorMint(treasury.address, 'dogwifcoin'))
  assert.notEqual(a.mint, (await mirrorMint(treasury.address, 'pax-gold')).mint)
  assert.ok(a.seed.length <= 32)
})

async function build(createMint: boolean) {
  const treasury = await generateKeyPairSigner()
  const { mint, seed } = await mirrorMint(treasury.address, 'dogwifcoin')
  const wire = await buildBuyTransaction({
    amount: 5_000_000_000n,
    buyer: BUYER,
    createMint,
    lamports: 10_000_000n,
    lifetime: LIFETIME,
    mint,
    mintRent: 1_461_600n,
    seed,
    treasury,
  })
  const transaction = getTransactionDecoder().decode(Buffer.from(wire, 'base64'))
  const message = decompileTransactionMessage(getCompiledTransactionMessageDecoder().decode(transaction.messageBytes))
  return { message, mint, transaction, treasury }
}

test('pays the treasury and mints to the buyer in one transaction the buyer pays for', async () => {
  const { message, mint, treasury } = await build(false)
  const programs = (message.instructions as readonly Instruction[]).map((i) => i.programAddress)
  assert.deepEqual(programs, [ASSOCIATED_TOKEN_PROGRAM_ADDRESS, SYSTEM_PROGRAM_ADDRESS, TOKEN_PROGRAM_ADDRESS])
  assert.equal(message.feePayer.address, BUYER)

  const transfer = parseTransferSolInstruction(
    message.instructions[1] as Parameters<typeof parseTransferSolInstruction>[0],
  )
  assert.equal(transfer.accounts.source.address, BUYER)
  assert.equal(transfer.accounts.destination.address, treasury.address)
  assert.equal(transfer.data.amount, 10_000_000n)

  const [ata] = await findAssociatedTokenPda({ mint, owner: BUYER, tokenProgram: TOKEN_PROGRAM_ADDRESS })
  const mintTo = parseMintToInstruction(message.instructions[2] as Parameters<typeof parseMintToInstruction>[0])
  assert.equal(mintTo.accounts.token.address, ata)
  assert.equal(mintTo.accounts.mintAuthority.address, treasury.address)
  assert.equal(mintTo.data.amount, 5_000_000_000n)
})

test('creates the mirror mint first when it does not exist yet', async () => {
  const { message } = await build(true)
  assert.deepEqual(
    (message.instructions as readonly Instruction[]).map((i) => i.programAddress),
    [
      SYSTEM_PROGRAM_ADDRESS,
      TOKEN_PROGRAM_ADDRESS,
      ASSOCIATED_TOKEN_PROGRAM_ADDRESS,
      SYSTEM_PROGRAM_ADDRESS,
      TOKEN_PROGRAM_ADDRESS,
    ],
  )
})

test('is signed by the treasury and leaves only the buyer signature to add', async () => {
  const { transaction, treasury } = await build(true)
  assert.deepEqual(Object.keys(transaction.signatures).sort(), [BUYER, treasury.address].sort())
  assert.equal(transaction.signatures[BUYER], null)
  assert.ok(transaction.signatures[treasury.address])
})

test('pays out the token value in SOL, the exact inverse of a buy', () => {
  // 5 tokens at $0.122 is $0.61, which is 0.01 SOL at $61.
  assert.equal(payoutLamports({ amount: 5_000_000_000n, assetUsd: 0.122, solUsd: 61 }), 10_000_000n)
  const minted = mintAmount({ assetUsd: 3_743.29, lamports: 10_000_000n, solUsd: 61 })
  const back = payoutLamports({ amount: minted, assetUsd: 3_743.29, solUsd: 61 })
  assert.ok(back >= 9_999_000n && back <= 10_001_000n)
  assert.throws(() => payoutLamports({ amount: 1n, assetUsd: 0, solUsd: 61 }))
})

test('a sell needs tokens, a sensible size and a treasury that keeps its reserve', () => {
  const ok = { amount: 10n, held: 10n, payout: 10_000_000n, treasury: 5_000_000_000n }
  assert.equal(sellProblem(ok), undefined)
  assert.equal(sellProblem({ ...ok, held: 0n }), 'not held')
  assert.equal(sellProblem({ ...ok, held: 9n }), 'more than held')
  assert.equal(sellProblem({ ...ok, payout: MAX_PAYOUT + 1n }), 'too large')
  assert.equal(sellProblem({ ...ok, payout: MIN_PAYOUT - 1n }), 'too small')
  assert.equal(sellProblem({ ...ok, treasury: RESERVE + 10_000_000n - 1n }), 'treasury low')
  assert.equal(sellProblem({ ...ok, treasury: RESERVE + 10_000_000n }), undefined)
})

test('burns the seller tokens and pays them from the treasury, in one transaction the seller pays for', async () => {
  const treasury = await generateKeyPairSigner()
  const { mint } = await mirrorMint(treasury.address, 'dogwifcoin')
  const wire = await buildSellTransaction({
    amount: 2_500_000_000n,
    close: false,
    lamports: 5_000_000n,
    lifetime: LIFETIME,
    mint,
    seller: BUYER,
    treasury,
  })
  const transaction = getTransactionDecoder().decode(Buffer.from(wire, 'base64'))
  const message = decompileTransactionMessage(getCompiledTransactionMessageDecoder().decode(transaction.messageBytes))
  assert.equal(message.feePayer.address, BUYER)
  assert.deepEqual(
    (message.instructions as readonly Instruction[]).map((i) => i.programAddress),
    [TOKEN_PROGRAM_ADDRESS, SYSTEM_PROGRAM_ADDRESS],
  )

  const [ata] = await findAssociatedTokenPda({ mint, owner: BUYER, tokenProgram: TOKEN_PROGRAM_ADDRESS })
  const burn = parseBurnCheckedInstruction(message.instructions[0] as Parameters<typeof parseBurnCheckedInstruction>[0])
  assert.equal(burn.accounts.account.address, ata)
  assert.equal(burn.accounts.authority.address, BUYER)
  assert.equal(burn.data.amount, 2_500_000_000n)
  assert.equal(burn.data.decimals, DECIMALS)

  const pay = parseTransferSolInstruction(message.instructions[1] as Parameters<typeof parseTransferSolInstruction>[0])
  assert.equal(pay.accounts.source.address, treasury.address)
  assert.equal(pay.accounts.destination.address, BUYER)
  assert.equal(pay.data.amount, 5_000_000n)

  assert.equal(transaction.signatures[BUYER], null)
  assert.ok(transaction.signatures[treasury.address])
})

test('selling everything also closes the empty token account and returns its rent to the seller', async () => {
  const treasury = await generateKeyPairSigner()
  const { mint } = await mirrorMint(treasury.address, 'dogwifcoin')
  const wire = await buildSellTransaction({
    amount: 2_500_000_000n,
    close: true,
    lamports: 5_000_000n,
    lifetime: LIFETIME,
    mint,
    seller: BUYER,
    treasury,
  })
  const transaction = getTransactionDecoder().decode(Buffer.from(wire, 'base64'))
  const message = decompileTransactionMessage(getCompiledTransactionMessageDecoder().decode(transaction.messageBytes))
  assert.deepEqual(
    (message.instructions as readonly Instruction[]).map((i) => i.programAddress),
    [TOKEN_PROGRAM_ADDRESS, SYSTEM_PROGRAM_ADDRESS, TOKEN_PROGRAM_ADDRESS],
  )
  const [ata] = await findAssociatedTokenPda({ mint, owner: BUYER, tokenProgram: TOKEN_PROGRAM_ADDRESS })
  const close = parseCloseAccountInstruction(
    message.instructions[2] as Parameters<typeof parseCloseAccountInstruction>[0],
  )
  assert.equal(close.accounts.account.address, ata)
  assert.equal(close.accounts.destination.address, BUYER)
  assert.equal(close.accounts.owner.address, BUYER)
})
