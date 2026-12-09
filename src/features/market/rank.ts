export interface Signals {
  address: string
  /** Creation time of the oldest known pool. */
  createdAt?: string
  freezeRevoked?: boolean
  gtScore?: number
  honeypot: boolean
  liquidityUsd?: number
  mintRevoked?: boolean
  top10Percent?: number
}

export interface Ranked extends Signals {
  /** Drained, concentrated in very few wallets, or unsellable. */
  risky: boolean
  score: number
}

export interface Report {
  cloneCount: number
  original: Ranked | undefined
  ranked: Ranked[]
  /** Share of the other tokens that are risky, from 0 to 1. */
  riskyShare: number
}

interface Raw {
  info: {
    data: {
      attributes: {
        freeze_authority?: string | null
        gt_score?: number | null
        holders?: { distribution_percentage?: { top_10?: string | null } } | null
        is_honeypot?: boolean | string | null
        mint_authority?: string | null
      }
    }
  }
  pools: { data: { attributes: { pool_created_at?: string | null } }[] }
  token: { data: { attributes: { address: string; total_reserve_in_usd?: string | null } } }
}

const number = (value: string | number | null | undefined) =>
  value === null || value === undefined ? undefined : Number(value)

// CoinGecko says "no" when an authority is revoked, null when it does not know.
const revoked = (authority: string | null | undefined) => (authority ? authority === 'no' : undefined)

/** Combines the token, token info and token pools responses for one mint. */
export function toSignals({ info, pools, token }: Raw): Signals {
  const details = info.data.attributes
  return {
    address: token.data.attributes.address,
    createdAt: pools.data.flatMap((pool) => pool.attributes.pool_created_at ?? []).sort()[0],
    freezeRevoked: revoked(details.freeze_authority),
    gtScore: number(details.gt_score),
    honeypot: details.is_honeypot === true || details.is_honeypot === 'yes',
    liquidityUsd: number(token.data.attributes.total_reserve_in_usd),
    mintRevoked: revoked(details.mint_authority),
    top10Percent: number(details.holders?.distribution_percentage?.top_10),
  }
}

const MIN_LIQUIDITY_USD = 2_000
const MAX_TOP10_PERCENT = 85
const MIN_ORIGINAL_SCORE = 50

const clamp = (value: number) => Math.min(1, Math.max(0, value))

/** The three signals a person can read at a glance, each from 0 to 1. Unknown signals count as 0. */
export function trustFactors(token: Signals, now = Date.now()) {
  return {
    age: token.createdAt ? clamp((now - Date.parse(token.createdAt)) / (365 * 86_400_000)) : 0,
    holders: token.top10Percent === undefined ? 0 : clamp((90 - token.top10Percent) / 60),
    // $1K is nothing, $1M or more is full.
    liquidity: token.liquidityUsd ? clamp(Math.log10(token.liquidityUsd / 1_000) / 3) : 0,
  }
}

// Out of 100. Unknown signals earn nothing.
function score(token: Signals, now: number) {
  const { age, holders, liquidity } = trustFactors(token, now)

  return Math.round(
    35 * liquidity +
      20 * age +
      15 * holders +
      20 * clamp((token.gtScore ?? 0) / 100) +
      (token.mintRevoked ? 5 : 0) +
      (token.freezeRevoked ? 5 : 0),
  )
}

const isRisky = (token: Signals) =>
  token.honeypot || (token.liquidityUsd ?? 0) < MIN_LIQUIDITY_USD || (token.top10Percent ?? 0) >= MAX_TOP10_PERCENT

export function rank(tokens: Signals[], now = Date.now()): Report {
  const ranked = tokens
    .map((token) => ({ ...token, risky: isRisky(token), score: score(token, now) }))
    .sort((a, b) => b.score - a.score)
  const original = ranked.find((token) => !token.risky && token.score >= MIN_ORIGINAL_SCORE)
  const others = ranked.filter((token) => token !== original)

  return {
    cloneCount: others.length,
    original,
    ranked,
    riskyShare: others.length ? others.filter((token) => token.risky).length / others.length : 0,
  }
}
