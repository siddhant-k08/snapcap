import assert from 'node:assert/strict'
import { test } from 'node:test'

import { enqueue, MAX_QUEUE, pending, type QueuedSpot } from './queue.ts'

const NOW = Date.parse('2026-12-09T12:00:00Z')
const spot = (minutesAgo: number, query = 'WIF'): QueuedSpot => ({
  at: new Date(NOW - minutesAgo * 60_000).toISOString(),
  coin_id: 'dogwifcoin',
  image: null,
  kind: 'ticker',
  name: 'dogwifhat',
  query,
  solana_mint: null,
  symbol: 'WIF',
})

test('keeps spots in the order they were made', () => {
  const queue = enqueue(enqueue([], spot(5, 'A'), NOW), spot(1, 'B'), NOW)
  assert.deepEqual(
    queue.map((s) => s.query),
    ['A', 'B'],
  )
})

test('forgets spots older than a day, which the server would refuse anyway', () => {
  const queue = [spot(25 * 60, 'old'), spot(10, 'fresh')]
  assert.deepEqual(
    pending(queue, NOW).map((s) => s.query),
    ['fresh'],
  )
})

test('keeps only the newest when the queue is full', () => {
  let queue: QueuedSpot[] = []
  for (let i = MAX_QUEUE + 5; i > 0; i--) queue = enqueue(queue, spot(i, `q${i}`), NOW)
  assert.equal(queue.length, MAX_QUEUE)
  assert.equal(queue.at(-1)?.query, 'q1')
})
