import type { ScanRow } from '../market/portfolio.ts'

/** A spot made while the wallet had no session, waiting to be posted with its original time. */
export type QueuedSpot = Omit<ScanRow, 'wallet'> & { at: string }

/** The spot function takes 20 per call and refuses anything older than a day. */
export const MAX_QUEUE = 20
const MAX_AGE_MS = 24 * 3_600_000

export function pending(queue: QueuedSpot[], now: number) {
  return queue.filter((spot) => now - Date.parse(spot.at) < MAX_AGE_MS)
}

export function enqueue(queue: QueuedSpot[], spot: QueuedSpot, now: number) {
  return [...pending(queue, now), spot].slice(-MAX_QUEUE)
}
