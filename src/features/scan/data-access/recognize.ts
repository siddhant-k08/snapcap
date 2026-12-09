import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'

import { FUNCTIONS_URL } from '@/features/market/data-access/cg-get'
import type { Query } from '@/features/market/resolve'
import { responseError } from '@/features/core/errors'

/** Sends a photo to the vision function and turns the answer into a market query. */
export async function recognize(uri: string): Promise<Query | undefined> {
  const resized = await ImageManipulator.manipulate(uri).resize({ width: 1024 }).renderAsync()
  const { base64 } = await resized.saveAsync({ base64: true, compress: 0.8, format: SaveFormat.JPEG })

  const response = await fetch(`${FUNCTIONS_URL}/vision`, {
    body: JSON.stringify({ image: base64 }),
    headers: { 'content-type': 'application/json' },
    method: 'POST',
  })
  if (!response.ok) {
    throw responseError(
      response.status,
      await response.json().catch(() => null),
      'Could not recognize the photo. Try again.',
    )
  }

  const { brand, candidate_tickers, type } = (await response.json()) as {
    brand: string | null
    candidate_tickers: string[]
    type: string
  }
  if ((type === 'brand' || type === 'commodity') && brand) return { kind: 'asset', query: brand }
  if (type === 'meme' && candidate_tickers[0]) return { kind: 'ticker', query: candidate_tickers[0] }
  return undefined
}
