import type { Image, Provider } from './handler.ts'

const PROMPT = `Identify what in this photo has a financial market. Reply with JSON only:
{"type":"brand"|"meme"|"commodity"|"other","brand":string|null,"meme":string|null,"candidate_tickers":string[]}
- brand: a company's product, logo or storefront. "brand" is the company name; tickers are its stock symbol.
- meme: an internet meme, mascot or meme coin. "meme" is its common name; tickers are likely crypto token symbols.
  Name the most specific variant: accessories and details matter. A plain Shiba Inu is Doge (DOGE), but one wearing a knitted hat is dogwifhat (WIF).
  List up to 3 tickers, most specific first.
- commodity: physical gold or silver. "brand" is "gold" or "silver".
- other: nothing above is clearly visible. Do not guess.`

const TIMEOUT_MS = 12_000

async function post(url: string, headers: Record<string, string>, body: object) {
  const response = await fetch(url, {
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json', ...headers },
    method: 'POST',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  if (!response.ok) throw new Error(`${response.status} ${(await response.text()).slice(0, 200)}`)
  return response.json()
}

export const gemini = (apiKey: string): Provider => ({
  name: 'gemini',
  async run({ data, mimeType }: Image) {
    const result = await post(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',
      { 'x-goog-api-key': apiKey },
      {
        contents: [{ parts: [{ text: PROMPT }, { inline_data: { data, mime_type: mimeType } }] }],
        generationConfig: { responseMimeType: 'application/json' },
      },
    )
    return result.candidates[0].content.parts.map((part: { text?: string }) => part.text ?? '').join('')
  },
})

export const groq = (apiKey: string): Provider => ({
  name: 'groq',
  async run({ data, mimeType }: Image) {
    const result = await post(
      'https://api.groq.com/openai/v1/chat/completions',
      { authorization: `Bearer ${apiKey}` },
      {
        messages: [
          {
            content: [
              { text: PROMPT, type: 'text' },
              { image_url: { url: `data:${mimeType};base64,${data}` }, type: 'image_url' },
            ],
            role: 'user',
          },
        ],
        model: 'qwen/qwen3.8-27b',
        reasoning_effort: 'none',
        response_format: { type: 'json_object' },
      },
    )
    return result.choices[0].message.content
  },
})
