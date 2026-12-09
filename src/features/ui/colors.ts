import { useUniwind } from 'uniwind'

/**
 * Field-guide palette. Lime is the gecko (CoinGecko, brand and action); mint is Solana's own green and is kept for
 * on-chain moments only (live, confirmed, devnet), so the two never compete.
 */
export interface Colors {
  /** Action fill. */
  lime: string
  /** Lime for text and icons on the page ground: darker in light mode to keep contrast. */
  limeText: string
  /** Text on lime. */
  onLime: string
  /** Solana green: live, on-chain, confirmed. */
  mint: string
  bg: string
  /** Cards and the dock. */
  surface: string
  /** Pressed cards, inputs, chips. */
  raised: string
  line: string
  ink: string
  muted: string
  faint: string
  gain: string
  loss: string
  warn: string
  /** Wash behind a lime tinted block. */
  limeWash: string
  /** The one dark field card, dark in both themes. */
  hero: string
  onHero: string
  heroMuted: string
}

const dark: Colors = {
  bg: '#0A120D',
  faint: '#4B5C51',
  gain: '#8CC351',
  hero: '#15261B',
  heroMuted: '#8A9C8F',
  ink: '#EEF4E8',
  line: '#1E2D23',
  lime: '#8CC351',
  limeText: '#8CC351',
  limeWash: 'rgba(140,195,81,0.12)',
  loss: '#FF6B61',
  mint: '#14F195',
  muted: '#8A9C8F',
  onHero: '#EEF4E8',
  onLime: '#0A120D',
  raised: '#1A281F',
  surface: '#111C15',
  warn: '#F2B544',
}

const light: Colors = {
  bg: '#F1F5EA',
  faint: '#A5B2A3',
  gain: '#4F8A1F',
  hero: '#0E1A12',
  heroMuted: '#8A9C8F',
  ink: '#0E1A12',
  line: '#DCE4D3',
  lime: '#8CC351',
  limeText: '#3F7417',
  limeWash: 'rgba(140,195,81,0.18)',
  loss: '#D9412F',
  mint: '#0FA86C',
  muted: '#5C6E61',
  onHero: '#EEF4E8',
  onLime: '#0A120D',
  raised: '#E7EEDD',
  surface: '#FFFFFF',
  warn: '#B7791F',
}

export function useColors(): Colors {
  return useUniwind().theme === 'light' ? light : dark
}

export const FONT = {
  display: 'BricolageGrotesque_800ExtraBold',
  mono: 'GeistMono_500Medium',
  monoBold: 'GeistMono_600SemiBold',
  regular: 'BricolageGrotesque_500Medium',
  semibold: 'BricolageGrotesque_600SemiBold',
} as const
