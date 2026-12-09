import assert from 'node:assert/strict'
import { test } from 'node:test'

import { clientIp, guard, type Limit, tooMany } from './limit.ts'

const request = (headers: Record<string, string>) => new Request('https://x.co/fn', { headers, method: 'POST' })

test("prefers Cloudflare's connecting IP, which a caller cannot set", () => {
  assert.equal(clientIp(request({ 'cf-connecting-ip': '1.2.3.4', 'x-forwarded-for': 'spoofed, 5.6.7.8' })), '1.2.3.4')
})

test('falls back to the last forwarded hop: the one the gateway appended, not one the caller typed', () => {
  assert.equal(clientIp(request({ 'x-forwarded-for': 'spoofed, 9.9.9.9, 5.6.7.8' })), '5.6.7.8')
  assert.equal(clientIp(request({ 'x-forwarded-for': '5.6.7.8' })), '5.6.7.8')
})

test('an unknown caller still gets a key, so it is limited as one group', () => {
  assert.equal(clientIp(request({})), 'unknown')
})

test('too many requests says when to come back', async () => {
  const response = tooMany(90)
  assert.equal(response.status, 429)
  assert.equal(response.headers.get('retry-after'), '90')
  assert.deepEqual(await response.json(), { error: 'too many requests', retryAfter: 90 })
})

test('guard runs the handler while under every limit, and refuses at the first one over', async () => {
  const seen: string[] = []
  const counts = new Map<string, number>()
  const limit: Limit = async (key, max) => {
    seen.push(key)
    counts.set(key, (counts.get(key) ?? 0) + 1)
    return counts.get(key)! <= max
  }
  const handler = guard(limit, 'vision', [{ max: 2, seconds: 3600 }], async () => new Response('ok'))
  const call = () => handler(request({ 'cf-connecting-ip': '1.2.3.4' }))

  assert.equal((await call()).status, 200)
  assert.equal((await call()).status, 200)
  const refused = await call()
  assert.equal(refused.status, 429)
  assert.equal(refused.headers.get('retry-after'), '3600')
  assert.deepEqual([...new Set(seen)], ['vision:1.2.3.4:3600'])
})

test('a broken limiter lets requests through rather than taking the app down', async () => {
  const handler = guard(
    async () => {
      throw new Error('db down')
    },
    'cg',
    [{ max: 1, seconds: 60 }],
    async () => new Response('ok'),
  )
  assert.equal((await handler(request({}))).status, 200)
})
