import assert from 'node:assert/strict'
import { test } from 'node:test'

import { activeWallet, offerSeeker, seekerAccount, seekerSignInOutput } from './seeker-adapter.ts'

const ADDRESS = 'Bv7XqTgMfrXbQXQ2CoZ6XqTgW1Ezr3XZ8dZ9n5h5kBfP'

test('a Seeker authorization becomes the same account shape the screens already read', () => {
  assert.equal(seekerAccount(null), undefined)
  assert.equal(seekerAccount({ accounts: [] }), undefined)
  assert.deepEqual(seekerAccount({ accounts: [{ address: ADDRESS, label: 'Seed Vault' }] }), {
    address: ADDRESS,
    label: 'Seed Vault',
  })
  assert.deepEqual(seekerAccount({ accounts: [{ address: ADDRESS }] }), { address: ADDRESS, label: 'Seeker' })
})

test('a Seeker sign-in reads like a wallet-ui sign-in to the verify step', () => {
  const signature = new Uint8Array(64).fill(7)
  const signedMessage = new TextEncoder().encode('siddhant-k08.github.io wants you to sign in')
  assert.deepEqual(seekerSignInOutput({ address: ADDRESS, publicKey: new Uint8Array(32), signature, signedMessage }), {
    account: { address: ADDRESS },
    signature,
    signedMessage,
  })
})

test('a held Seeker authorization wins; otherwise the MWA account, otherwise nothing', () => {
  assert.equal(activeWallet({ mwa: true, seeker: true }), 'seeker')
  assert.equal(activeWallet({ mwa: true, seeker: false }), 'mwa')
  assert.equal(activeWallet({ mwa: false, seeker: false }), undefined)
})

test('the Seeker button only shows on a certified device', () => {
  assert.equal(offerSeeker('certified'), true)
  assert.equal(offerSeeker('other'), false)
  assert.equal(offerSeeker('none'), false)
  assert.equal(offerSeeker(undefined), false)
})
