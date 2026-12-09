import type { Query } from '../market/resolve.ts'
import { parseText } from './parse-text.ts'

export interface Size {
  height: number
  width: number
}

export interface TextLine {
  box: Size & { x: number; y: number }
  text: string
}

/** The OCR library's `x` and `y` are wrong, so the box is rebuilt from its centre and size. */
export function toBox(frame: Size & { boundingCenterX: number; boundingCenterY: number }) {
  const { boundingCenterX, boundingCenterY, height, width } = frame
  return { height, width, x: boundingCenterX - width / 2, y: boundingCenterY - height / 2 }
}

export interface Detection {
  key: string
  query: Query
  x: number
  y: number
}

export interface Label extends Detection {
  seenAt: number
}

export const MAX_LABELS = 5
const KEEP_MS = 1500

function queries(text: string): Query[] {
  const { addresses, names, tickers } = parseText(text)
  return [
    ...addresses.map((query): Query => ({ kind: 'address', query })),
    ...tickers.map((query): Query => ({ kind: 'ticker', query })),
    // Metals are real-world assets; the other known names are coins.
    ...names.map((query): Query => ({ kind: query === 'gold' || query === 'silver' ? 'asset' : 'name', query })),
  ]
}

/** Finds things with markets in OCR lines and places them in view coordinates. */
export function detect(lines: TextLine[], image: Size, view: Size): Detection[] {
  // The preview fills the view, so the image is scaled up and centred, cropping the overflow.
  const scale = Math.max(view.width / image.width, view.height / image.height)
  const offsetX = (view.width - image.width * scale) / 2
  const offsetY = (view.height - image.height * scale) / 2
  const found = new Map<string, Detection>()

  for (const { box, text } of lines) {
    for (const query of queries(text)) {
      const key = `${query.kind}:${query.query}`
      if (!found.has(key)) {
        found.set(key, {
          key,
          query,
          // Pinned under the middle of the text, so the tag hangs from it instead of covering it.
          x: Math.round((box.x + box.width / 2) * scale + offsetX),
          y: Math.round((box.y + box.height) * scale + offsetY),
        })
      }
    }
  }
  return [...found.values()]
}

/** Merges a new frame into the labels on screen, so they do not flicker or jump. */
export function track(labels: Label[], detections: Detection[], now: number): Label[] {
  const incoming = new Map(detections.map((d) => [d.key, d]))
  const kept = labels.flatMap((label) => {
    const next = incoming.get(label.key)
    incoming.delete(label.key)
    if (next) return [{ ...next, seenAt: now, x: (label.x + next.x) / 2, y: (label.y + next.y) / 2 }]
    return now - label.seenAt < KEEP_MS ? [label] : []
  })
  const added = [...incoming.values()].map((d) => ({ ...d, seenAt: now }))
  return [...kept, ...added].slice(0, MAX_LABELS)
}
