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
  parseMintToInstruction,
  TOKEN_PROGRAM_ADDRESS,
} from '@solana-program/token'

import { buildBuyTransaction, DECIMALS, mintAmount, mirrorMint } from './build.ts'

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
