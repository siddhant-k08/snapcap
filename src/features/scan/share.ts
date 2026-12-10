import type { Verdict } from '../market/asset.ts'
import { formatChange, plural } from './ui/format.ts'

/** The trust check in one line for the share card. Snapcap's point is telling the real token from its copies. */
export function cardVerdict(label: Verdict['label'] | undefined, lookalikes: number) {
  if (label === 'Original')
    return lookalikes ? `The original, checked against ${plural(lookalikes, 'lookalike')}` : 'The original'
  if (label === 'Lookalike') return 'A lookalike, not the original'
  if (label === 'Unverified') return 'Not verified'
  return undefined
}

export function cardChange(change24h: number | undefined) {
  const change = formatChange(change24h)
  return change ? `${change} today` : undefined
}
