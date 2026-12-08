export interface ParsedText {
  addresses: string[]
  names: string[]
  tickers: string[]
}

// Names that are rarely ordinary words. Anything else is left to $TICKER or the image recognizers.
const KNOWN_NAMES = [
  'bitcoin',
  'bonk',
  'dogecoin',
  'dogwifhat',
  'ethereum',
  'fartcoin',
  'gold',
  'jupiter',
  'popcat',
  'silver',
  'solana',
]

const NAME = new RegExp(`\\b(${KNOWN_NAMES.join('|')})\\b`, 'gi')
// A letter first, so amounts like $100 or $5k never match.
const TICKER = /(?<![A-Za-z0-9$])\$([A-Za-z][A-Za-z0-9]{1,9})(?![A-Za-z0-9])/g
const BASE58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
const ADDRESS = /(?<![A-Za-z0-9])[1-9A-HJ-NP-Za-km-z]{32,44}(?![A-Za-z0-9])/g

function decodedLength(value: string) {
  let number = 0n
  for (const char of value) number = number * 58n + BigInt(BASE58.indexOf(char))
  const leadingZeros = value.length - value.replace(/^1+/, '').length
  const hex = number === 0n ? '' : number.toString(16)
  return leadingZeros + Math.ceil(hex.length / 2)
}

const unique = (values: string[]) => [...new Set(values)]

export function parseText(text: string): ParsedText {
  return {
    // A Solana address is exactly 32 bytes, which rules out long words and other hashes.
    addresses: unique((text.match(ADDRESS) ?? []).filter((value) => decodedLength(value) === 32)),
    names: unique(Array.from(text.matchAll(NAME), (match) => match[1].toLowerCase())),
    tickers: unique(Array.from(text.matchAll(TICKER), (match) => match[1].toUpperCase())),
  }
}
