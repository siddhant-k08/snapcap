import type { Query } from '../market/resolve.ts'

export interface TrayItem {
  query: Query
  /** The resolved token (CoinGecko id or Solana mint), so a ticker and a name for the same coin are one find. */
  token: string
}

export const MAX_TRAY = 12

/** Adds a find to the scanner's catch tray: newest first, one entry per token, oldest dropped past the limit. */
export function addToTray(tray: TrayItem[], item: TrayItem): TrayItem[] {
  if (tray[0]?.token === item.token && tray[0].query.query === item.query.query) return tray
  return [item, ...tray.filter((i) => i.token !== item.token)].slice(0, MAX_TRAY)
}
