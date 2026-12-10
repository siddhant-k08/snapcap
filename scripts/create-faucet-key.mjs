// Creates a devnet-only key in supabase/.env and prints only its public address.
//   node scripts/create-faucet-key.mjs                           -> FAUCET_SECRET_KEY (buy/sell treasury, mint authority)
//   node scripts/create-faucet-key.mjs FAUCET_WALLET_SECRET_KEY  -> the faucet's own wallet
import { generateKeyPairSync } from 'node:crypto'
import { appendFileSync, existsSync, readFileSync } from 'node:fs'

import { getAddressDecoder } from '@solana/kit'

const name = process.argv[2] ?? 'FAUCET_SECRET_KEY'
if (!/^[A-Z_]+$/.test(name)) {
  console.error(`Not a variable name: ${name}`)
  process.exit(1)
}

const file = 'supabase/.env'
if (existsSync(file) && new RegExp(`^${name}=.`, 'm').test(readFileSync(file, 'utf8'))) {
  console.error(`${name} already exists in supabase/.env`)
  process.exit(1)
}

const jwk = generateKeyPairSync('ed25519').privateKey.export({ format: 'jwk' })
const publicKey = Buffer.from(jwk.x, 'base64url')
const secretKey = [...Buffer.from(jwk.d, 'base64url'), ...publicKey]

appendFileSync(file, `\n${name}=${JSON.stringify(secretKey)}\n`, { mode: 0o600 })
console.log(`${name} address (devnet): ${getAddressDecoder().decode(publicKey)}`)
