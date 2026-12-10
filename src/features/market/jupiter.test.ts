import assert from 'node:assert/strict'
import { test } from 'node:test'

import { quoteLine, quoteUrl, readQuote, swapUrl } from './jupiter.ts'

const WIF = 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm'
const SOL = 'So11111111111111111111111111111111111111112'

test('asks Jupiter for an exact-in SOL quote in lamports', () => {
  assert.equal(
    quoteUrl(WIF, 10_000_000n),
    `https://lite-api.jup.ag/swap/v1/quote?inputMint=${SOL}&outputMint=${WIF}&amount=10000000&slippageBps=50`,
  )
})

test('links to the same swap on Jupiter', () => {
  assert.equal(swapUrl(WIF), `https://jup.ag/swap?sell=${SOL}&buy=${WIF}`)
})

test('reads the amount out in whole tokens and the impact as a percent', () => {
  const quote = readQuote({ outAmount: '5019330', priceImpactPct: '0.1480828691986770593' }, 6)
  assert.equal(quote?.tokens, 5.01933)
  assert.ok(Math.abs((quote?.impactPercent ?? 0) - 14.808) < 0.001)
})

test('no amount, an error or unknown decimals means no quote', () => {
  assert.equal(readQuote({ error: 'Could not find any route' }, 6), undefined)
  assert.equal(readQuote({ outAmount: '0', priceImpactPct: '0' }, 6), undefined)
  assert.equal(readQuote({ outAmount: '5019330', priceImpactPct: '0' }, undefined), undefined)
})

test('says what the same SOL buys on mainnet, with the impact to one decimal', () => {
  assert.equal(
    quoteLine({ impactPercent: 0, lamports: 10_000_000n, symbol: 'WIF', tokens: 5.01933 }),
    'On mainnet, 0.01 SOL gets about 5.019 WIF via Jupiter, 0.0% price impact.',
  )
  assert.equal(
    quoteLine({ impactPercent: 0.004, lamports: 50_000_000n, symbol: 'BONK', tokens: 1_587_301.6 }),
    'On mainnet, 0.05 SOL gets about 1,587,302 BONK via Jupiter, under 0.1% price impact.',
  )
})
