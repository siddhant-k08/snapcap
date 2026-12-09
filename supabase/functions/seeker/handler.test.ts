import assert from 'node:assert/strict'
import { test } from 'node:test'

import { handle, MAX_WALLETS, type Profile } from './handler.ts'

const A = '4aQqdp7ZFv3TaCaFRMgYTtDfakWQT3SA42UmveVFQuBn'
const B = '9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin'

function setup(
  lookup: (wallet: string) => Promise<Profile> = async () => ({ sgt: false, skr: null }),
  resolve: (name: string) => Promise<string | null> = async () => null,
) {
  const cache = new Map<string, Profile>()
  const lookups: string[] = []
  const deps = {
    cache: {
      get: async (wallets: string[]) => new Map(wallets.flatMap((w) => (cache.has(w) ? [[w, cache.get(w)!]] : []))),
      set: async (wallet: string, profile: Profile) => void cache.set(wallet, profile),
    },
    lookup: async (wallet: string) => {
      lookups.push(wallet)
      return lookup(wallet)
    },
    resolve,
  }
  const post = (body: unknown) =>
    handle(new Request('https://x.co/seeker', { body: JSON.stringify(body), method: 'POST' }), deps)
  return { cache, lookups, post }
}

test('rejects anything but POST', async () => {
  const response = await handle(new Request('https://x.co/seeker'), {
    cache: { get: async () => new Map(), set: async () => {} },
    lookup: async () => ({ sgt: false, skr: null }),
    resolve: async () => null,
  })
  assert.equal(response.status, 405)
})

test('rejects bad wallet lists', async () => {
  const { post } = setup()
  assert.equal((await post({})).status, 400)
  assert.equal((await post({ wallets: 'x' })).status, 400)
  assert.equal((await post({ wallets: ['not a wallet'] })).status, 400)
  assert.equal((await post({ wallets: Array(MAX_WALLETS + 1).fill(A) })).status, 400)
})

test('returns an empty profile map for no wallets', async () => {
  const { post } = setup()
  const response = await post({ wallets: [] })
  assert.deepEqual(await response.json(), { profiles: {} })
})

test('a wallet with no Seeker shows nothing and no error', async () => {
  const { post } = setup()
  const response = await post({ wallets: [A] })
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { profiles: { [A]: { sgt: false, skr: null } } })
})

test('returns the name and badge for a Seeker wallet', async () => {
  const { post } = setup(async () => ({ sgt: true, skr: 'alice.skr' }))
  const body = await (await post({ wallets: [A] })).json()
  assert.deepEqual(body.profiles[A], { sgt: true, skr: 'alice.skr' })
})

test('looks each wallet up once, even when repeated, and caches it', async () => {
  const { lookups, post } = setup()
  await post({ wallets: [A, A, B] })
  assert.deepEqual(lookups.sort(), [A, B].sort())
  await post({ wallets: [A, B] })
  assert.equal(lookups.length, 2)
})

test('a failed lookup is left out and not cached, the rest still return', async () => {
  const { cache, post } = setup(async (wallet) => {
    if (wallet === A) throw new Error('rpc down')
    return { sgt: true, skr: null }
  })
  const response = await post({ wallets: [A, B] })
  assert.equal(response.status, 200)
  const { profiles } = await response.json()
  assert.equal(profiles[A], undefined)
  assert.equal(profiles[B].sgt, true)
  assert.equal(cache.has(A), false)
})

test('turns a .skr name into its owner for search', async () => {
  const asked: string[] = []
  const { post } = setup(undefined, async (name) => (asked.push(name), A))
  const response = await post({ name: ' Alice.skr ' })
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { address: A, name: 'alice.skr' })
  assert.deepEqual(asked, ['alice.skr'])
})

test('a name without .skr is taken as a .skr name', async () => {
  const { post } = setup(undefined, async () => A)
  assert.deepEqual(await (await post({ name: '@alice' })).json(), { address: A, name: 'alice.skr' })
})

test('rejects names that cannot be .skr names before spending any RPC', async () => {
  const { post } = setup(undefined, async () => {
    throw new Error('must not be called')
  })
  for (const name of ['', 'a b', 'sub.alice.skr', 'alice.sol', 'x'.repeat(64), 42, null]) {
    assert.equal((await post({ name })).status, 400, String(name))
  }
})

test('an unregistered name is a 404, a broken RPC a 503, never the other way round', async () => {
  assert.equal((await setup(undefined, async () => null).post({ name: 'nobody.skr' })).status, 404)
  const down = setup(undefined, async () => {
    throw new Error('rpc down')
  })
  assert.equal((await down.post({ name: 'alice.skr' })).status, 503)
})
