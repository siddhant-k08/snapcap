// Creates a devnet-only treasury key in supabase/.env and prints only its public address.
import { generateKeyPairSync } from 'node:crypto'
import { appendFileSync, existsSync, readFileSync } from 'node:fs'

import { getAddressDecoder } from '@solana/kit'

const file = 'supabase/.env'
if (existsSync(file) && /^FAUCET_SECRET_KEY=./m.test(readFileSync(file, 'utf8'))) {
  console.error('FAUCET_SECRET_KEY already exists in supabase/.env')
  process.exit(1)
}

const jwk = generateKeyPairSync('ed25519').privateKey.export({ format: 'jwk' })
const publicKey = Buffer.from(jwk.x, 'base64url')
const secretKey = [...Buffer.from(jwk.d, 'base64url'), ...publicKey]

appendFileSync(file, `\nFAUCET_SECRET_KEY=${JSON.stringify(secretKey)}\n`, { mode: 0o600 })
console.log(`Treasury address (devnet): ${getAddressDecoder().decode(publicKey)}`)
