// Standard or url-safe base64, with or without padding.
const BASE64 = /^[A-Za-z0-9+/_-]+={0,2}$/

/**
 * wallet-ui 4.4 turns the wallet's base64 signature and signed message into bytes with TextEncoder instead of
 * decoding them, so a 64-byte signature arrives as base64 text. When a wallet such as Phantom has no native sign-in,
 * the MWA library signs the message itself and returns url-safe base64 without padding. This decodes either form
 * back to bytes. Real bytes pass through: a sign-in message has spaces and newlines, so it never looks like base64.
 */
export function walletBytes(value: Uint8Array) {
  const text = new TextDecoder().decode(value)
  if (!BASE64.test(text) || text.length % 4 === 1) return value
  const standard = text.replace(/-/g, '+').replace(/_/g, '/')
  const padded = standard + '='.repeat((4 - (standard.length % 4)) % 4)
  return Uint8Array.from(atob(padded), (char) => char.charCodeAt(0))
}
