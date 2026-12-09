# Snapcap

An Android app where you point your camera at something and it tells you what its market is.

I built it for the Long Tail hackathon (CoinGecko API x Superteam), in the Solana Mobile track. The idea came from
scrolling X: someone posts `$WIF`, and to find out what that actually is you have to copy it, open another app, search,
and then work out which of the 30 tokens called WIF is the real one. Snapcap does that in one look.

![Screens from the app](docs/redesign.png)

Everything runs on Solana devnet with test SOL. There's no real money in it anywhere.

## What it does

Point the Scan tab at a tweet, a screen or a piece of paper and it reads tickers, coin names and Solana addresses as
you move the phone, and pins a little price tag next to each one. For things without text, like a sneaker, a meme or a
gold bar, you tap the shutter and it works out what you're looking at. A Nike shoe turns into tokenized Nike stock, a
dog in a knitted hat turns into WIF, a gold bar turns into PAXG.

Tapping a tag opens the token: price, 24h change, a week of chart, and whether it's the original or a lookalike. That
last part was the bit I cared about most. For any Solana ticker it pulls every token with the same symbol, ranks them
by liquidity, age, holders and GeckoTerminal's score, and tells you which one is real and how many of the others look
sketchy.

From there you can buy it. Since none of this should need real funds, the buy is a devnet "mirror": you pay devnet
SOL and get a devnet copy of the token, priced at the live CoinGecko rate. New wallets get 0.05 test SOL automatically,
so you can try a buy straight after signing in.

A few other things:

- You can share a screenshot to Snapcap from any app and it opens straight to the token.
- The Spotted tab shows what other people have been scanning.
- If you're on a Seeker, your `.skr` name shows up in the feed, and wallets holding a Seeker Genesis Token get a small
  badge.

## How it works

The app is Expo / React Native. Text recognition happens on the phone with ML Kit through `react-native-vision-camera`,
so live tags don't need the network until it's time to look up a price.

The backend is Supabase. A handful of Edge Functions do the work that needs keys or a server:

- `cg` proxies CoinGecko. It only allows the endpoints the app uses, and caches responses in Postgres so a busy feed
  doesn't burn through the API plan.
- `vision` takes a snapped photo and asks Gemini Flash-Lite what it is, falling back to Groq if Gemini is down or rate
  limited. Results are cached by image hash.
- `buy` builds the mirror purchase as a single transaction. The buyer's SOL goes to a treasury and the treasury mints
  the token to the buyer in the same transaction, so it either all happens or none of it does.
- `faucet` hands out the starter test SOL, once per wallet.
- `seeker` looks up `.skr` names and Seeker tokens on mainnet for the feed.

CoinGecko endpoints in use: `/search`, `/coins/{id}`, `/simple/price`, the RWA endpoints for tokenized stocks and
commodities, and the GeckoTerminal on-chain endpoints for Solana pools, token info, holders and OHLCV.

Wallet connection is Mobile Wallet Adapter, so it works with Phantom, Solflare, the Seeker wallet, or Solana Mobile's
Fake Wallet for testing. Signing in is a single Sign In With Solana approval.

## Running it

If you just want to try it, ask me for the APK. You'll also need a Solana wallet app on the phone, and Fake Wallet is
the easiest for testing.

To build it yourself you need Node 22+ and the Android SDK, plus a phone with USB debugging or an emulator. It uses
native modules, so Expo Go won't work.

```bash
npm install
npm run android
```

After the first build, `npx expo start --dev-client` is enough.

The app points at my Supabase project, so that's all you need. If you want your own backend, copy
`supabase/.env.example` to `supabase/.env`, fill in the keys (CoinGecko, Gemini, Groq, and a devnet treasury key from
`node scripts/create-faucet-key.mjs`), then:

```bash
npx supabase link
npx supabase secrets set --env-file supabase/.env
npx supabase db push --remote
npm run deploy:faucet && npm run deploy:buy && npm run deploy:seeker
npx supabase functions deploy cg vision --remote
```

and change the project URL in `src/features/market/data-access/cg-get.ts`.

Tests: `npm test` (76 of them, mostly the parser, the lookalike ranking and the transaction builder).

## Notes

No API keys are in the app. The only thing shipped in the APK is Supabase's publishable key, and the database rules
decide what that can touch.

Scans are public. Anything you scan shows up in Spotted with your wallet address. Photos you snap are sent for
recognition but not stored, only a hash of them.

Still to do: friends (follow people and see their scans), choosing how much to buy, a tray that keeps what you found
while scanning, and some hardening on the public endpoints before the hackathon ends.

Market data from [CoinGecko](https://www.coingecko.com), on-chain data from
[GeckoTerminal](https://www.geckoterminal.com). Apache 2.0.
