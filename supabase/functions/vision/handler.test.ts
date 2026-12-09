import assert from 'node:assert/strict'
import { test } from 'node:test'

import { type Deps, handle, MAX_IMAGE_CHARS, type Recognition } from './handler.ts'

// Base64 of a JPEG header, enough for type detection.
const JPEG = '/9j/4AAQSkZJRg=='
const NIKE = '{"type":"brand","brand":"Nike","meme":null,"candidate_tickers":["NKE"]}'

function setup(first: () => Promise<string>, second: () => Promise<string> = async () => NIKE) {
  const calls: string[] = []
  const cache = new Map<string, Recognition>()
  const provider = (name: string, run: () => Promise<string>) => ({
    name,
    run: async () => {
      calls.push(name)
      return run()
    },
  })
  const deps: Deps = {
    cache: {
      get: async (hash: string) => cache.get(hash),
      set: async (hash: string, value: Recognition) => void cache.set(hash, value),
    },
    providers: [provider('gemini', first), provider('groq', second)],
  }
  const post = (body: unknown) =>
    handle(new Request('https://x.co/vision', { body: JSON.stringify(body), method: 'POST' }), deps)
  return { calls, deps, post }
}

const fail = async (): Promise<string> => {
  throw new Error('429')
}

test('returns the first provider result and caches it by image', async () => {
  const { calls, post } = setup(async () => NIKE)
  const first = await post({ image: JPEG })
  const second = await post({ image: JPEG })

  assert.deepEqual(await first.json(), { brand: 'Nike', candidate_tickers: ['NKE'], meme: null, type: 'brand' })
  assert.equal(first.headers.get('x-cache'), 'MISS')
  assert.equal(second.headers.get('x-cache'), 'HIT')
  assert.deepEqual(calls, ['gemini'])
})

test('falls back when the first provider fails or answers nonsense', async () => {
  for (const broken of [fail, async () => 'I think it is a shoe']) {
    const { calls, post } = setup(broken)
    const res = await post({ image: JPEG })
    assert.equal(res.headers.get('x-provider'), 'groq')
    assert.deepEqual(calls, ['gemini', 'groq'])
  }
})

test('cleans up model output', async () => {
  const messy =
    '<think>{no}</think>```json\n{"type":"MEME","meme":"dogwifhat","candidate_tickers":["$wif",5,"WIF"]}\n```'
  const res = await setup(async () => messy).post({ image: JPEG })
  assert.deepEqual(await res.json(), { brand: null, candidate_tickers: ['WIF'], meme: 'dogwifhat', type: 'meme' })
})

test('reports failure without caching when every provider fails', async () => {
  const { calls, post } = setup(fail, fail)
  assert.equal((await post({ image: JPEG })).status, 502)
  await post({ image: JPEG })
  assert.equal(calls.length, 4)
})

test('rejects missing, oversized or non-image input', async () => {
  const { calls, deps, post } = setup(async () => NIKE)
  for (const body of [{}, null, { image: 'aGVsbG8=' }, { image: '/9j/' + 'A'.repeat(MAX_IMAGE_CHARS) }]) {
    assert.equal((await post(body)).status, 400)
  }
  assert.equal((await handle(new Request('https://x.co/vision'), deps)).status, 405)
  assert.equal(calls.length, 0)
})

test('a fresh image is refused once the daily recognition budget is spent, a cached one still answers', async () => {
  const { deps, post } = setup(async () => NIKE)
  deps.quota = async () => false
  const fresh = await post({ image: JPEG })
  assert.equal(fresh.status, 429)
  assert.deepEqual(await fresh.json(), { error: 'daily recognition limit reached' })

  deps.quota = async () => true
  assert.equal((await post({ image: JPEG })).status, 200)
  deps.quota = async () => false
  assert.equal((await post({ image: JPEG })).status, 200)
})
