import { getTransferSolInstruction } from '@solana-program/system'
import {
  address,
  appendTransactionMessageInstruction,
  createKeyPairSignerFromBytes,
  createSolanaRpc,
  createTransactionMessage,
  getBase64EncodedWireTransaction,
  getSignatureFromTransaction,
  lamports,
  pipe,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  signTransactionMessageWithSigners,
} from '@solana/kit'

// 0.05 SOL: enough for several demo buys plus fees.
const AMOUNT = lamports(50_000_000n)
const rpc = createSolanaRpc('https://api.devnet.solana.com')

export async function sendDevnetSol(secretKey: Uint8Array, to: string): Promise<string> {
  const treasury = await createKeyPairSignerFromBytes(secretKey)
  const { value: blockhash } = await rpc.getLatestBlockhash().send()

  const message = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayerSigner(treasury, m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(blockhash, m),
    (m) =>
      appendTransactionMessageInstruction(
        getTransferSolInstruction({ amount: AMOUNT, destination: address(to), source: treasury }),
        m,
      ),
  )
  const transaction = await signTransactionMessageWithSigners(message)

  // Preflight simulation rejects an empty treasury here, which releases the claim.
  await rpc.sendTransaction(getBase64EncodedWireTransaction(transaction), { encoding: 'base64' }).send()
  return getSignatureFromTransaction(transaction)
}
