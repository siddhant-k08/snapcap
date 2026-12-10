import { formatTokenAmount } from './estimate.ts'

// Read only: Jupiter's free quote API, no key. Nothing is signed or sent.
const QUOTE_API = 'https://lite-api.jup.ag/swap/v1/quote'
const SOL_MINT = 'So11111111111111111111111111111111111111112'

/** What the same SOL would buy on mainnet right now. */
export interface Quote {
  impactPercent: number
  tokens: number
}

export const quoteUrl = (mint: string, lamports: bigint) =>
  `${QUOTE_API}?inputMint=${SOL_MINT}&outputMint=${mint}&amount=${lamports}&slippageBps=50`

export const swapUrl = (mint: string) => `https://jup.ag/swap?sell=${SOL_MINT}&buy=${mint}`

/** Jupiter gives base units and the impact as a fraction; without the token's decimals there is nothing to show. */
export function readQuote(
  response: { error?: string; outAmount?: string; priceImpactPct?: string },
  decimals: number | undefined,
): Quote | undefined {
  const units = Number(response.outAmount)
  if (decimals === undefined || !Number.isFinite(units) || units <= 0) return undefined
  const impact = Number(response.priceImpactPct ?? 0)
  return { impactPercent: Number.isFinite(impact) ? impact * 100 : 0, tokens: units / 10 ** decimals }
}

export function quoteLine({ impactPercent, lamports, symbol, tokens }: Quote & { lamports: bigint; symbol: string }) {
  const impact = impactPercent > 0 && impactPercent < 0.05 ? 'under 0.1%' : `${impactPercent.toFixed(1)}%`
  const sol = String(Number(lamports) / 1e9)
  return `On mainnet, ${sol} SOL gets about ${formatTokenAmount(tokens)} ${symbol} via Jupiter, ${impact} price impact.`
}
