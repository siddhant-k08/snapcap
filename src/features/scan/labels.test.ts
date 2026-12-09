import assert from 'node:assert/strict'
import { test } from 'node:test'

import { detect, MAX_LABELS, toBox, track } from './labels.ts'

// A 720x1280 camera image shown in a 360x640 view: everything halves.
const image = { height: 1280, width: 720 }
const view = { height: 640, width: 360 }
const line = (text: string, x = 100, y = 200) => ({ box: { height: 40, width: 120, x, y }, text })

test('turns recognized lines into queries pinned under their text', () => {
  assert.deepEqual(detect([line('buy $WIF'), line('Fine Gold', 400, 600)], image, view), [
    { key: 'ticker:WIF', query: { kind: 'ticker', query: 'WIF' }, x: 80, y: 120 },
    { key: 'asset:gold', query: { kind: 'asset', query: 'gold' }, x: 230, y: 320 },
  ])
})

test('maps coordinates when the preview is cropped to fill the view', () => {
  // Same image in a square view: scaled by 0.5 and cropped 140 above and below.
  const [found] = detect([line('$WIF')], image, { height: 360, width: 360 })
  assert.deepEqual([found.x, found.y], [80, -20])
})

test('keeps one entry per thing and ignores plain text', () => {
  const found = detect([line('hello'), line('$WIF'), line('$wif again', 10, 10), line('bitcoin')], image, view)
  assert.deepEqual(
    found.map((d) => d.key),
    ['ticker:WIF', 'name:bitcoin'],
  )
})

const at = (key: string, x: number) => ({ key, query: { kind: 'ticker' as const, query: key }, x, y: 0 })

test('keeps a label briefly after it disappears, then drops it', () => {
  const first = track([], [at('a', 0)], 1000)
  assert.equal(track(first, [], 2000).length, 1)
  assert.equal(track(first, [], 3000).length, 0)
})

test('smooths movement and keeps order stable', () => {
  const first = track([], [at('a', 0), at('b', 0)], 1000)
  const next = track(first, [at('b', 10), at('a', 100)], 1100)
  assert.deepEqual(
    next.map((l) => [l.key, l.x]),
    [
      ['a', 50],
      ['b', 5],
    ],
  )
})

test('caps the number of labels without evicting visible ones', () => {
  const keys = ['a', 'b', 'c', 'd', 'e', 'f', 'g']
  const labels = track(
    [],
    keys.map((k) => at(k, 0)),
    1000,
  )
  assert.equal(labels.length, MAX_LABELS)
  assert.equal(track(labels, [at('g', 0)], 1100)[0].key, 'a')
})

test('rebuilds the box from its centre, ignoring the wrong corner reported by the OCR library', () => {
  // Values captured from the library on Android.
  const frame = { boundingCenterX: 567, boundingCenterY: 624, height: 290, width: 496, x: 283.5, y: 646 }
  assert.deepEqual(toBox(frame), { height: 290, width: 496, x: 319, y: 479 })
})
