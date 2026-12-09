export function createChain(rpcUrl: string): {
  lookup: (wallet: string) => Promise<import('./handler.ts').Profile>
  resolve: (name: string) => Promise<string | null>
}
