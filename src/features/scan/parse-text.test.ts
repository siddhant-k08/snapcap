import assert from 'node:assert/strict'
import { test } from 'node:test'

import { parseText } from './parse-text.ts'

const WIF = 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm'
const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'

test('finds tickers, uppercased and without duplicates', () => {
  assert.deepEqual(parseText('aping $wif and $BONK, more $WIF. ($POPCAT)').tickers, ['WIF', 'BONK', 'POPCAT'])
})

test('ignores money amounts and stray dollar signs', () => {
  const text = 'Price $100, mcap $5k, vol $1.2M, US$ 40, $ $$ ca$h A$AP $X $THISISWAYTOOLONG'
  assert.deepEqual(parseText(text).tickers, [])
})

test('finds Solana addresses in prose, labels and URLs', () => {
  const text = `CA: ${WIF}\nhttps://pump.fun/coin/${BONK}?ref=1 ${WIF}`
  assert.deepEqual(parseText(text).addresses, [WIF, BONK])
})

test('rejects things that only look like addresses', () => {
  const signature = WIF + BONK
  const evm = '0x6982508145454Ce325dDbE47a25d4ec3d2311933'
  const word = 'a'.repeat(40)
  const wrongLength = 'z'.repeat(44)
  assert.deepEqual(parseText(`${signature} ${evm} ${word} ${wrongLength}`).addresses, [])
})

test('finds known token and commodity names as whole words', () => {
  const text = 'DOGWIFHAT to the moon. Fine Gold 999.9 bar, Bitcoin, bitcoin'
  assert.deepEqual(parseText(text).names, ['dogwifhat', 'gold', 'bitcoin'])
})

test('does not find names inside other words', () => {
  assert.deepEqual(parseText('Goldman bonkers silverware solanaceae').names, [])
})

test('handles noisy OCR output and empty input', () => {
  assert.deepEqual(parseText('|| ~~ 10:42 5G 87%\n@@ $WIF!!\n--- l1I0O'), {
    addresses: [],
    names: [],
    tickers: ['WIF'],
  })
  assert.deepEqual(parseText(''), { addresses: [], names: [], tickers: [] })
})
