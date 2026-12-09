import { getBase58Encoder } from '@solana/kit'
import { verifySignIn } from '@solana/wallet-standard-util'

import type { Issued, Proof } from './handler.ts'

/**
 * Checks a Sign In With Solana signature against the payload the server issued. The verifying key comes from the
 * address, never from the request: verifySignIn does not check that the two agree.
 */
export function verifySiws(issued: Issued, { address, signature, signedMessage }: Proof) {
  const publicKey = getBase58Encoder().encode(address)
  if (publicKey.length !== 32) return false
  try {
    return verifySignIn(
      { ...issued, address },
      {
        account: { address, chains: [], features: [], publicKey: new Uint8Array(publicKey) },
        signature: new Uint8Array(signature),
        signedMessage: new Uint8Array(signedMessage),
      },
    )
  } catch {
    return false
  }
}
