import assert from 'node:assert/strict'
import { generateKeyPairSync, sign } from 'node:crypto'
import { test } from 'node:test'

import { getBase58Decoder } from '@solana/kit'
import { createSignInMessage } from '@solana/wallet-standard-util'

import { verifySiws } from './chain.ts'

function wallet() {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519')
  const raw = publicKey.export({ format: 'der', type: 'spki' }).subarray(-32)
  return { address: getBase58Decoder().decode(raw), privateKey }
}

const issued = {
  chainId: 'solana:devnet',
  domain: 'siddhant-k08.github.io',
  expirationTime: '2026-12-09T12:05:00.000Z',
  issuedAt: '2026-12-09T12:00:00.000Z',
  nonce: 'nonce123456789ab',
  statement: 'Sign in to Snapcap. Devnet only, no real funds.',
  uri: 'https://siddhant-k08.github.io/snapcap/',
  version: '1',
}

function signedBy(signer: ReturnType<typeof wallet>, address: string) {
  const message = createSignInMessage({ ...issued, address })
  return { signature: Array.from(sign(null, message, signer.privateKey)), signedMessage: Array.from(message) }
}

test('accepts a real Sign In With Solana signature from the named wallet', () => {
  const alice = wallet()
  assert.equal(verifySiws(issued, { address: alice.address, ...signedBy(alice, alice.address) }), true)
})

test("refuses a message naming someone else's wallet, signed with your own key", () => {
  const alice = wallet()
  const mallory = wallet()
  assert.equal(verifySiws(issued, { address: alice.address, ...signedBy(mallory, alice.address) }), false)
})

test('refuses a signature over a different nonce', () => {
  const alice = wallet()
  const proof = signedBy(alice, alice.address)
  assert.equal(verifySiws({ ...issued, nonce: 'othernonce123456' }, { address: alice.address, ...proof }), false)
})
