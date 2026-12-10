import { finite, formatUsd } from '../scan/ui/format.ts'
import { formatCompactUsd } from './asset.ts'

/** The figures and links under a token's chart. Any of them may be missing. */
export interface Stats {
  ath?: number
  /** Percent from the all-time high, negative below it. */
  athChange?: number
  fdv?: number
  liquidity?: number
  marketCap?: number
  volume24h?: number
  website?: string
  x?: string
}

type Usd = { usd?: number | null }

interface CoinPage {
  links?: { homepage?: string[]; twitter_screen_name?: string | null }
  market_data?: {
    ath?: Usd
    ath_change_percentage?: Usd
    market_cap?: Usd
    total_volume?: Usd
  }
}

interface TokenAttributes {
  fdv_usd?: string | null
  market_cap_usd?: string | null
  total_reserve_in_usd?: string | null
  volume_usd?: { h24?: string | null }
}

interface TokenInfo {
  twitter_handle?: string | null
  websites?: string[]
}

// Zero means CoinGecko does not know, not that it is worth nothing.
const amount = (value: unknown) => {
  const n = finite(typeof value === 'string' ? Number(value) : value)
  return n ? n : undefined
}

// Only https pages open from the sheet; anything else could be a scheme we never meant to launch.
const website = (urls: (string | undefined)[] = []) => urls.find((url) => url && /^https:\/\/[^\s/]+/.test(url))
const handle = (name: string | null | undefined) => (name && /^\w{1,15}$/.test(name) ? name : undefined)

/** From CoinGecko's /coins/{id}. */
export function coinStats({ links, market_data: m }: CoinPage): Stats {
  return {
    ath: amount(m?.ath?.usd),
    athChange: finite(m?.ath_change_percentage?.usd),
    marketCap: amount(m?.market_cap?.usd),
    volume24h: amount(m?.total_volume?.usd),
    website: website(links?.homepage),
    x: handle(links?.twitter_screen_name),
  }
}

/** From GeckoTerminal's token and token info, for tokens CoinGecko does not list. */
export function tokenStats(token: TokenAttributes, info: TokenInfo = {}): Stats {
  return {
    fdv: amount(token.fdv_usd),
    liquidity: amount(token.total_reserve_in_usd),
    marketCap: amount(token.market_cap_usd),
    volume24h: amount(token.volume_usd?.h24),
    website: website(info.websites),
    x: handle(info.twitter_handle),
  }
}

/** Label and value lines, in reading order, leaving out what is unknown. Liquidity is left to the trust bars. */
export function statRows(stats: Stats) {
  const rows: { label: string; value: string }[] = []
  const add = (label: string, value: number | undefined) => {
    if (value !== undefined) rows.push({ label, value: formatCompactUsd(value) })
  }
  add('Market cap', stats.marketCap)
  add('FDV', stats.marketCap === undefined ? stats.fdv : undefined)
  add('24h volume', stats.volume24h)
  if (stats.ath !== undefined) {
    const below = stats.athChange === undefined ? undefined : -stats.athChange
    const where = below === undefined ? '' : below < 0.05 ? ', at its high' : `, ${below.toFixed(1)}% below`
    rows.push({ label: 'All-time high', value: `${formatUsd(stats.ath)}${where}` })
  }
  return rows
}

export function statLinks(stats: Stats) {
  const links: { label: string; url: string }[] = []
  // React Native's URL lacks some getters, so the host is read by hand.
  const host = stats.website?.replace(/^https:\/\/(www\.)?/, '').split(/[/?#]/)[0]
  if (stats.website && host) links.push({ label: host, url: stats.website })
  if (stats.x) links.push({ label: `@${stats.x} on X`, url: `https://x.com/${stats.x}` })
  return links
}
