# Snapcap

An Android app where you point your camera at something and it tells you what its market is.

I built it for the Long Tail hackathon (CoinGecko API x Superteam), in the Solana Mobile track. The idea came from
scrolling X: someone posts `$WIF`, and to find out what that actually is you have to copy it, open another app, search,
and then work out which of the 30 tokens called WIF is the real one. Snapcap does that in one look.

![Screens from the app](docs/redesign.png)

Everything runs on Solana devnet with test SOL. There's no real money in it anywhere.

## What it does

Point the Scan tab at a tweet, a screen or a piece of paper and it reads tickers, coin names and Solana addresses as
you move the phone, and hangs a little price tag under each one. Everything it finds also drops into a tray at the
bottom, so you can look away and still tap back into it. For things without text, like a sneaker, a meme or a gold bar,
you tap the shutter and it works out what you're looking at. A Nike shoe turns into tokenized Nike stock, a dog in a
knitted hat turns into WIF, a gold bar turns into PAXG.

Tapping a tag opens the token: price, 24h change, a week of chart, and whether it's the original or a lookalike. That
last part was the bit I cared about most. For any Solana ticker it pulls every token with the same symbol, ranks them
by liquidity, age, holders and GeckoTerminal's score, and tells you which one is real. The three bars under the verdict
show why.

From there you can buy it. Since none of this should need real funds, the buy is a devnet "mirror": you pick an amount
of devnet SOL, it tells you how much of the token you'll get before you sign, and you get a devnet copy priced at the
live CoinGecko rate. New wallets get 0.05 test SOL automatically, so you can try a buy straight after signing in.

The Spotted tab is the social side. Global shows what everyone is scanning and what's trending today (counted by
different wallets, so one person repeating a ticker can't game it). Friends shows only people you follow. Tap anyone's
name for their profile, or search for someone by their `.skr` name or wallet address.

You can also share a screenshot to Snapcap from any app and it opens straight to the token.

## How CoinGecko API is used

Every number in the app comes from CoinGecko, through a small proxy so the API key never ships in the APK.

- `/search` and `/coins/{id}` turn a ticker or name into a coin, and give its Solana mint when it has one.
- `/simple/price` gives prices and 24h change. The Spotted feed asks for all its tokens in one call.
- `/rwas/list` and `/rwas/{id}` cover tokenized stocks and commodities, which is how a sneaker becomes NKE and a gold
  bar becomes PAXG.
- GeckoTerminal's on-chain endpoints do the Solana side: `/onchain/search/pools` finds every pool trading a symbol,
  `/tokens/{address}` and `/tokens/{address}/info` give price, liquidity, holder spread and GeckoTerminal's trust score
  for the lookalike check, `/tokens/{address}/pools` gives each token's age, and `/pools/{address}/ohlcv` draws the
  7-day charts.
- The devnet buy prices the mirror token at the live CoinGecko rate, so what you get matches the real market.

The proxy only allows those paths and caches each one for one to sixty minutes in Postgres. Attribution to CoinGecko
and GeckoTerminal sits wherever the data shows.

## How Solana Mobile is used

- Wallets connect through Mobile Wallet Adapter, so the app works with the Seeker wallet, Phantom, Solflare, or Solana
  Mobile's Fake Wallet for testing. I started from the Solana Mobile Expo template.
- Signing in is one Sign In With Solana approval. The server issues the message and checks the signature against the
  address, so a spot in the feed really came from the wallet it says.
- Buys are real devnet transactions: the backend builds and partly signs them, and your wallet signs and sends them.
- On a Seeker, your `.skr` name replaces your address in the feed (always next to the short address, since anyone can
  send you a name), and wallets holding a Seeker Genesis Token get a badge. Both use Solana Mobile's own packages
  (`@solana-mobile/skr-domain` and `@solana-mobile/skr-genesis-token`). Search finds people by `.skr` name too.
- It's built around the phone itself: the camera, on-device text recognition, and the Android share sheet.

## How it works

The app is Expo / React Native. Text recognition happens on the phone with ML Kit through `react-native-vision-camera`,
so live tags don't need the network until it's time to look up a price.

The backend is Supabase. A handful of Edge Functions do the work that needs keys or a server:

- `cg` is the CoinGecko proxy described above.
- `vision` takes a snapped photo and asks Gemini Flash-Lite what it is, falling back to Groq if Gemini is down. Results
  are cached by image hash, and there's a daily budget so the free model tiers don't run dry.
- `buy` builds the mirror purchase as a single transaction. Your SOL goes to a treasury and the treasury mints you the
  token in the same transaction, so it either all happens or none of it does.
- `faucet` hands out the starter test SOL.
- `session` and `spot` handle the signed-in session and post your scans to the feed as your wallet.
- `seeker` looks up `.skr` names and Seeker tokens on mainnet.

Every public function is rate limited per IP, and a GitHub Action pings the database daily so the free project doesn't
fall asleep.

## Running it

The easiest way is the APK on the [Releases](https://github.com/siddhant-k08/snapcap/releases) page. You'll also need a
Solana wallet app on the phone. Fake Wallet is the easiest for testing; with Phantom, switch on Testnet Mode first.

To build it yourself you need Node 22+ and the Android SDK, plus a phone with USB debugging or an emulator. It uses
native modules, so Expo Go won't work.

```bash
npm install
npm run android
```

After the first build, `npx expo start --dev-client` is enough.

The app points at my Supabase project, so that's all you need. If you want your own backend, copy `.env.example` to
`supabase/.env`, fill in the keys (CoinGecko, Gemini, Groq), create the two devnet wallets with
`node scripts/create-faucet-key.mjs` and `node scripts/create-faucet-key.mjs FAUCET_WALLET_SECRET_KEY`, send the faucet
wallet some devnet SOL, then:

```bash
npx supabase link
npx supabase secrets set --env-file supabase/.env
npx supabase db push --remote
npm run deploy:faucet && npm run deploy:buy && npm run deploy:seeker && npm run deploy:session && npm run deploy:spot
npx supabase functions deploy cg vision --remote
```

and change the project URL in `src/features/market/data-access/cg-get.ts`.

Tests: `npm test` runs 143 of them, mostly the text parser, the lookalike ranking, the transaction builder, the
sign-in checks and the rate limiter.

## Notes

No API keys are in the app. The only thing shipped in the APK is Supabase's publishable key, and the database rules
decide what that can touch.

Scans are public. Anything you scan shows up in Spotted with your wallet address. Photos you snap are sent for
recognition but not stored, only a hash of them. Your follow list stays on your phone.

Market data from [CoinGecko](https://www.coingecko.com), on-chain data from
[GeckoTerminal](https://www.geckoterminal.com). Apache 2.0.
