const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/

/**
 * wallet-ui 4.4 turns the wallet's base64 signature and signed message into bytes with TextEncoder instead of
 * decoding them, so a 64-byte signature arrives as 88 bytes of base64 text. This decodes that text back. Real bytes
 * pass through: a signed-in message has spaces and newlines, so it never looks like base64.
 */
export function walletBytes(value: Uint8Array) {
  const text = new TextDecoder().decode(value)
  if (value.length % 4 !== 0 || !BASE64.test(text)) return value
  return Uint8Array.from(atob(text), (char) => char.charCodeAt(0))
}
