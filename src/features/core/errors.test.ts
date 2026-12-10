import assert from 'node:assert/strict'
import { test } from 'node:test'

import { friendlyMessage, OFFLINE, responseError } from './errors.ts'

test('a rate limit asks the person to wait', () => {
  assert.equal(
    responseError(429, { error: 'too many requests' }, 'x').message,
    'Too many requests. Wait a minute and try again.',
  )
})

test("the day's photo budget being spent says text scanning still works", () => {
  assert.equal(
    responseError(429, { error: 'daily recognition limit reached' }, 'x').message,
    'Photo recognition is resting until tomorrow. Pointing at a ticker, name or address still works.',
  )
})

test('a caller can word its own rate limit, and other failures use the fallback', () => {
  assert.equal(responseError(429, null, 'x', 'Come back tomorrow.').message, 'Come back tomorrow.')
  assert.equal(responseError(502, { error: 'upstream' }, 'Could not do it.').message, 'Could not do it.')
})

test('a dropped connection reads as offline, whatever the platform calls it', () => {
  for (const message of [
    'Network request failed',
    'fetch failed: java.net.UnknownHostException: Unable to resolve host "x.supabase.co"',
    'Failed to fetch',
  ]) {
    assert.equal(friendlyMessage(new TypeError(message), 'fallback'), OFFLINE)
  }
})

test('our own messages pass through; raw errors become the fallback', () => {
  assert.equal(
    friendlyMessage(responseError(429, null, 'x'), 'fallback'),
    'Too many requests. Wait a minute and try again.',
  )
  assert.equal(
    friendlyMessage(new Error('JSON Parse error: Unexpected token <'), 'Something broke.'),
    'Something broke.',
  )
  assert.equal(friendlyMessage('nope', 'Something broke.'), 'Something broke.')
})

test('a trade the wallet approved too late reads as expired, not as a wallet code', async () => {
  const { EXPIRED } = await import('./errors.ts')
  for (const message of ['-2/payloads invalid for signing', 'Blockhash not found', 'block height exceeded']) {
    assert.equal(friendlyMessage(new Error(message), message), EXPIRED)
  }
})
