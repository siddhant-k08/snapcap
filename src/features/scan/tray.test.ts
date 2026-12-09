import assert from 'node:assert/strict'
import { test } from 'node:test'

import { addToTray, MAX_TRAY, type TrayItem } from './tray.ts'

const item = (token: string, query = token): TrayItem => ({ query: { kind: 'ticker', query }, token })

test('puts the newest find first', () => {
  const tray = addToTray(addToTray([], item('wif')), item('bonk'))
  assert.deepEqual(
    tray.map((i) => i.token),
    ['bonk', 'wif'],
  )
})

test('keeps one entry per token, moving a repeat to the front with its latest query', () => {
  let tray = addToTray([], item('wif', 'WIF'))
  tray = addToTray(tray, item('bonk'))
  tray = addToTray(tray, item('wif', 'dogwifhat'))
  assert.deepEqual(
    tray.map((i) => i.token),
    ['wif', 'bonk'],
  )
  assert.equal(tray[0].query.query, 'dogwifhat')
})

test('returns the same tray when the newest find is already first, so nothing re-renders', () => {
  const tray = addToTray([], item('wif'))
  assert.equal(addToTray(tray, item('wif')), tray)
})

test('drops the oldest past the limit', () => {
  let tray: TrayItem[] = []
  for (let i = 0; i < MAX_TRAY + 3; i++) tray = addToTray(tray, item(`t${i}`))
  assert.equal(tray.length, MAX_TRAY)
  assert.equal(tray[0].token, `t${MAX_TRAY + 2}`)
  assert.equal(tray.at(-1)?.token, 't3')
})
