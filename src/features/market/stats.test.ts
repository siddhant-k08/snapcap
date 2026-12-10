import assert from 'node:assert/strict'
import { test } from 'node:test'

import { coinStats, statLinks, statRows, tokenStats } from './stats.ts'

const coin = {
  links: { homepage: ['', 'https://dogwifcoin.org'], twitter_screen_name: 'dogwifcoin' },
  market_data: {
    ath: { usd: 4.83 },
    ath_change_percentage: { usd: -97.56749 },
    market_cap: { usd: 117253755 },
    total_volume: { usd: 44258455 },
  },
}

test('a CoinGecko coin shows market cap, volume and how far it sits below its high', () => {
  assert.deepEqual(statRows(coinStats(coin)), [
    { label: 'Market cap', value: '$117.3M' },
    { label: '24h volume', value: '$44.3M' },
    { label: 'All-time high', value: '$4.83, 97.6% below' },
  ])
})

test('a coin at its high says so instead of 0.0% below', () => {
  const rows = statRows(
    coinStats({
      ...coin,
      market_data: { ...coin.market_data, ath: { usd: 0.12 }, ath_change_percentage: { usd: -0.01 } },
    }),
  )
  assert.equal(rows[2]?.value, '$0.120, at its high')
})

test('missing figures are left out rather than shown as zero', () => {
  assert.deepEqual(statRows(coinStats({ market_data: { market_cap: { usd: 0 }, total_volume: { usd: null } } })), [])
  assert.deepEqual(statRows(coinStats({})), [])
})

const token = {
  fdv_usd: '117252528.06',
  market_cap_usd: null,
  total_reserve_in_usd: '2361047.43',
  volume_usd: { h24: '548077.52' },
}

test('a Solana-only token shows FDV, liquidity and volume from GeckoTerminal', () => {
  assert.deepEqual(statRows(tokenStats(token)), [
    { label: 'FDV', value: '$117.3M' },
    { label: 'Liquidity', value: '$2.4M' },
    { label: '24h volume', value: '$548K' },
  ])
})

test('links are the first https website and the X handle', () => {
  assert.deepEqual(statLinks(coinStats(coin)), [
    { label: 'dogwifcoin.org', url: 'https://dogwifcoin.org' },
    { label: '@dogwifcoin on X', url: 'https://x.com/dogwifcoin' },
  ])
  const info = { twitter_handle: 'wif', websites: ['https://wif.example/'] }
  assert.deepEqual(statLinks(tokenStats(token, info)), [
    { label: 'wif.example', url: 'https://wif.example/' },
    { label: '@wif on X', url: 'https://x.com/wif' },
  ])
})

test('unsafe or malformed links are dropped', () => {
  const info = { twitter_handle: 'no/slashes', websites: ['javascript:alert(1)', 'http://plain.example'] }
  assert.deepEqual(statLinks(tokenStats(token, info)), [])
})
