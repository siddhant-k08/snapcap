export function createBuyer(options: {
  get: (path: string) => Promise<unknown>
  rpcUrl: string
  secretKey: Uint8Array
}): Promise<
  (asset: import('./handler.ts').Asset, buyer: string, lamports: bigint) => Promise<import('./handler.ts').Prepared>
>
