import assert from 'node:assert/strict'
import { test } from 'node:test'

import { type Book, bookPnl, recordBuy, recordSell, totalPnl } from './book.ts'

const near = (actual: number | undefined, expected: number) =>
  assert.ok(actual !== undefined && Math.abs(actual - expected) < 1e-9, `${actual} ≈ ${expected}`)

test('a buy adds units and what they cost', () => {
  const book = recordBuy(recordBuy({}, 'wif', 2_000_000_000n, 0.24), 'wif', 1_000_000_000n, 0.15)
  assert.deepEqual(book.wif, { costUsd: 0.39, units: '3000000000' })
})

test('a sell keeps the average cost: half the units, half the cost basis', () => {
  const book = recordSell(recordBuy({}, 'wif', 4_000_000_000n, 0.4), 'wif', 2_000_000_000n)
  assert.equal(book.wif.units, '2000000000')
  near(book.wif.costUsd, 0.2)
})

test('selling everything, or more than the book knows about, forgets the token', () => {
  assert.equal(recordSell(recordBuy({}, 'wif', 1n, 1), 'wif', 1n).wif, undefined)
  assert.equal(recordSell(recordBuy({}, 'wif', 1n, 1), 'wif', 5n).wif, undefined)
  assert.deepEqual(recordSell({}, 'wif', 5n), {})
})

test('profit and loss counts only units the book knows, valued at the live price', () => {
  // Bought 2 WIF for $0.20 (avg $0.10); now $0.12, so +$0.04, +20%.
  const book: Book = { wif: { costUsd: 0.2, units: '2000000000' } }
  const pnl = bookPnl(book.wif, 2_000_000_000n, 0.12)
  near(pnl?.usd, 0.04)
  near(pnl?.percent, 20)

  // The wallet holds 5 but the book knows 2 (3 bought on another phone): only the 2 count.
  near(bookPnl(book.wif, 5_000_000_000n, 0.12)?.usd, 0.04)

  // The wallet holds 1 (the rest left some other way): the book scales down to it.
  near(bookPnl(book.wif, 1_000_000_000n, 0.12)?.usd, 0.02)
  near(bookPnl(book.wif, 1_000_000_000n, 0.12)?.percent, 20)
})

test('no book entry or no price means no profit and loss, not a made-up one', () => {
  assert.equal(bookPnl(undefined, 1n, 1), undefined)
  assert.equal(bookPnl({ costUsd: 1, units: '1' }, 1n, undefined), undefined)
  assert.equal(bookPnl({ costUsd: 1, units: '1' }, 0n, 1), undefined)
})

test('the total adds every known position, and its percent is against what they cost', () => {
  const total = totalPnl([
    { costUsd: 0.2, percent: 20, usd: 0.04 },
    undefined,
    { costUsd: 0.2, percent: -50, usd: -0.1 },
  ])
  near(total?.usd, -0.06)
  // Costs were 0.2 and 0.2, so -0.06 on 0.4 is -15%.
  near(total?.percent, -15)
  assert.equal(totalPnl([undefined]), undefined)
})
