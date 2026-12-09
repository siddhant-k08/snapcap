const ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/
const LABEL = /^[a-z0-9-]{1,63}$/

/** What someone typed to find a person: a wallet address, or a .skr name with or without its suffix or an @. */
export function parseSearch(text: string): { address: string } | { error: string } | { name: string } {
  const value = text.trim()
  if (!value) return { error: 'Enter a .skr name or a wallet address.' }
  if (ADDRESS.test(value)) return { address: value }
  const label = value
    .replace(/^@/, '')
    .toLowerCase()
    .replace(/\.skr$/, '')
  return LABEL.test(label) ? { name: `${label}.skr` } : { error: 'That is not a .skr name or a wallet address.' }
}
