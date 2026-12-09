# Snapcap

**Point at it. See its market.**

Snapcap is an Android app that turns your phone camera into a market scanner. Point it at a tweet, a sneaker, a gold bar
or a token address, and it pins a live price tag on what it finds: the real token behind it, its price from CoinGecko,
and a warning if it has lookalikes. Tap the tag to see the full story, and buy it in one tap on Solana devnet.

Built for the **Long Tail hackathon (CoinGecko API x Superteam)**, Solana Mobile / Seeker track.

![Snapcap screens: onboarding, wallet, scanner, asset sheet, Spotted feed and settings](docs/redesign.png)

> Everything settles on **Solana devnet with test SOL**. No real money is involved anywhere in the app.

---

## Contents

- [What it does](#what-it-does)
- [A two-minute tour](#a-two-minute-tour)
- [How it works](#how-it-works)
- [Design](#design)
- [Tech stack](#tech-stack)
- [Project layout](#project-layout)
- [Run it yourself](#run-it-yourself)
- [Security and privacy](#security-and-privacy)
- [Status and roadmap](#status-and-roadmap)
- [Credits](#credits)

---

## What it does

| You point at | Snapcap finds | Example |
| --- | --- | --- |
| A ticker in a tweet or on a screen | The coin and its live price | `$WIF` becomes dogwifhat, $0.117, -6.4% today |
| A coin or project name | The best match across CoinGecko | "dogwifhat" |
| A Solana token address | That exact token, priced on chain | A 44-character mint address |
| A meme image | The meme coin it is about | A Shiba Inu in a knitted hat is WIF, a plain one is DOGE |
| A product or brand | Its tokenized stock | A Nike sneaker becomes tokenized NKE |
| Gold or silver | Tokenized commodities | A gold bar becomes PAXG and friends |

For every Solana token it also answers the question that matters most in the long tail: **is this the real one?** It
checks every token with the same ticker for liquidity, age, holders and GeckoTerminal score, marks the original, and
counts how many lookalikes look risky.

## A two-minute tour

1. **Connect.** The welcome screen shows a live `$WIF` tag with its real price, so you see what the app does before
   signing anything. "Connect wallet" signs you in with Sign In With Solana in a single approval. Works with Seeker,
   Phantom, Solflare or any Mobile Wallet Adapter wallet.
2. **Get test SOL.** A new wallet is funded automatically with 0.05 devnet SOL from Snapcap's own faucet, once per
   wallet.
3. **Scan.** Open the Scan tab and point at text: tickers, names and addresses get tagged live, on device, as you move.
   For anything without text (a sneaker, a meme, a gold bar), tap the shutter and an AI model identifies it.
4. **Check.** Tap a tag to open the asset sheet: price, 24h move, a 7-day chart, the verdict (Original, Lookalike or
   Unverified) and the ranked lookalikes.
5. **Buy.** Tap "Buy for 0.01 SOL", approve in your wallet, and the token lands in your wallet as a devnet mirror at the
   live CoinGecko price. The receipt links to Solana Explorer.
6. **Share.** Screenshot something in X or anywhere else and share it to Snapcap from the share sheet. It opens straight
   to that token's sheet.
7. **Spotted.** See what everyone else is scanning right now, with `.skr` names and a badge for Seeker owners.

## How it works

```mermaid
flowchart LR
  subgraph Phone["Android app (Expo, React Native)"]
    Cam["Camera + on-device OCR<br/>(ML Kit)"]
    UI["Tags, asset sheet,<br/>wallet, Spotted"]
    MWA["Mobile Wallet Adapter<br/>(sign in, sign and send)"]
  end
  subgraph Supabase["Supabase backend"]
    CG["cg<br/>CoinGecko proxy + cache"]
    VI["vision<br/>image to token"]
    BUY["buy<br/>builds the devnet trade"]
    FAU["faucet<br/>starter test SOL"]
    SEEK["seeker<br/>.skr names + SGT badges"]
    DB[("Postgres<br/>caches, scans, mirrors")]
  end
  Cam --> UI
  UI --> CG & VI & BUY & FAU & SEEK
  CG --> COIN["CoinGecko Pro API<br/>+ GeckoTerminal"]
  VI --> AI["Gemini Flash-Lite,<br/>Groq fallback"]
  BUY & FAU --> DEV["Solana devnet"]
  SEEK --> MAIN["Solana mainnet<br/>(read only)"]
  CG & VI & SEEK & BUY --> DB
  MWA --> DEV
```

### Recognition

- **Text, live and on device.** `react-native-vision-camera` with an ML Kit text-recognition frame processor reads
  every frame. A parser pulls out `$TICKERS`, Solana addresses and coin names, and a tracker keeps each tag pinned
  to its text as the camera moves.
- **Images, on demand.** The shutter sends a downscaled photo to the `vision` function. Gemini Flash-Lite names the
  brand, meme or commodity and suggests tickers, with Groq as an automatic fallback. Results are cached by image hash,
  so the same photo never costs a second call.

### Market data (CoinGecko)

All CoinGecko calls go through the `cg` Edge Function, which holds the API key, only allows a fixed list of
endpoints, and caches each response in Postgres for 1 to 60 minutes. Snapcap uses:

- `/search` and `/coins/{id}` to resolve names and tickers
- `/simple/price` for prices and 24h change
- `/rwas/*` for tokenized stocks and commodities
- GeckoTerminal on-chain endpoints for Solana tokens: pool search, token info, pools, top holders and OHLCV charts

### Lookalike check

For a Solana ticker, Snapcap searches up to three pages of pools by symbol and by name, then ranks the top candidates
by liquidity, age, holder count and GeckoTerminal's trust score. The oldest, deepest token is marked Original; new,
thin or concentrated ones are flagged as risky.

### The devnet mirror market

Real tokens live on mainnet, and nobody should need real money to try a hackathon app. So the `buy` function runs a
mirror market on devnet:

1. Each asset gets its own devnet mint, derived from a hash of the asset's identity, created on first purchase.
2. The function builds one atomic transaction: the buyer pays SOL to the treasury, and the treasury mints the buyer
   `SOL value / live CoinGecko price` worth of the mirror token.
3. The treasury signs as mint authority, the buyer signs and sends through their wallet. Either both halves happen or
   neither does.

Buys are capped between 0.001 and 0.05 SOL. Holdings on the Wallet tab are valued at live CoinGecko prices.

### Seeker extras

- **`.skr` names** replace wallet addresses in the Spotted feed, always shown beside the short address because anyone
  can send a name to any wallet.
- **Seeker badge** for wallets holding a Seeker Genesis Token, checked on mainnet with Solana Mobile's official
  packages and cached for an hour. It is display only and never gates anything.

## Design

The look is a **field guide for markets**: Snapcap spots tokens out in the world the way a naturalist spots species.

- **Colours:** a deep forest ground, CoinGecko's gecko lime for the brand and every action, and Solana's mint green kept
  only for on-chain moments (live, devnet, confirmed). No purple, no gradients.
- **Type:** Bricolage Grotesque for words, Geist Mono for numbers only, so prices and addresses always line up.
- **Signature details:** the logo is a gecko's eye inside a viewfinder; the same viewfinder corners frame the scanner
  and your balance. Scan results appear as specimen tags with a punched hole. The dock's centre key turns into the
  shutter when you are on the Scan tab.
- **Motion:** buttons give under your finger, tags pop in where they are found, and only first-run screens animate in.
  Reduced-motion settings are respected.
- **Light and dark** themes, plus a system option.

## Tech stack

**App:** Expo 58, React Native 0.88, Expo Router, TypeScript, TanStack Query, Reanimated, Uniwind,
`react-native-vision-camera` 5 with ML Kit OCR, `expo-share-intent`, `@solana/kit`, `@wallet-ui/react-native-kit`
(Mobile Wallet Adapter), `@solana-mobile/skr-domain` and `@solana-mobile/skr-genesis-token`.

**Backend:** Supabase Edge Functions (Deno) and Postgres with row-level security. Functions that use `@solana/kit` are
prebundled with esbuild.

**APIs:** CoinGecko Pro (including GeckoTerminal on-chain data), Google Gemini, Groq, Solana devnet and mainnet RPC.

**Tests:** 76 unit tests on Node's built-in runner, covering the text parser, label tracking, ranking, portfolio maths,
the transaction builder and every Edge Function handler.

## Project layout

```
src/
  app/                  Expo Router screens (tabs: Wallet, Scan, Spotted, Settings)
  features/
    scan/               camera, OCR parsing, live tags, asset sheet, share-sheet intake
    market/             resolving queries, lookalike ranking, prices, buying, holdings
    spotted/            the public feed
    seeker/             .skr names and Seeker badges
    wallet/             sign-in, balance, faucet, holdings, activity
    ui/                 the design kit (colours, type, buttons, tags, brackets)
supabase/
  functions/            cg, vision, faucet, buy, seeker
  migrations/           cache tables, scans feed, mirror mints, seeker cache
```

## Run it yourself

### Try the app

Ask the author for the release APK, then install it on an Android phone (Android 8 or newer) together with any
Solana mobile wallet. The free [Fake Wallet](https://github.com/solana-mobile/mobile-wallet-adapter) from Solana Mobile
works well for testing.

### Build from source

You need Node 22+, the Android SDK and either a phone with USB debugging or an Android emulator. Expo Go will not work:
the app uses native modules, so it runs as a development build.

```bash
npm install
npm run android
```

Then start Metro for later sessions:

```bash
npx expo start --dev-client
```

Release build (arm64 only, about 30 minutes the first time):

```bash
npx expo prebuild -p android
cd android && ./gradlew app:assembleRelease -PreactNativeArchitectures=arm64-v8a
```

The app talks to the author's hosted Supabase project out of the box, so the steps above are all you need.

### Run your own backend (optional)

1. Create a Supabase project and link it: `npx supabase link`.
2. Copy `supabase/.env.example` to `supabase/.env` and fill in a CoinGecko API key, a devnet treasury key
   (`node scripts/create-faucet-key.mjs`), and Gemini and Groq keys.
3. Push the secrets and the database, then deploy the functions:

   ```bash
   npx supabase secrets set --env-file supabase/.env
   npx supabase db push --remote
   npm run deploy:faucet && npm run deploy:buy && npm run deploy:seeker
   npx supabase functions deploy cg vision --remote
   ```

4. Point the app at your project in `src/features/market/data-access/cg-get.ts`.

### Tests

```bash
npm test
npm run typecheck:functions
```

## Security and privacy

- **No secrets in the app.** Every API key and the treasury key live in Supabase secrets. The only key in the APK is
  Supabase's publishable key, and row-level security decides what it can do.
- **Locked-down proxy.** The CoinGecko proxy only serves an allowlist of endpoints, so it cannot be used as an open
  relay for the API key.
- **Devnet only.** The treasury is a devnet key; nothing in Snapcap can move real funds.
- **Spots are public.** Scans you make appear in the public Spotted feed with your wallet address. Camera frames are
  read on your phone; only photos you snap are sent for recognition, and only their hash is stored.
- **Known limits.** The feed trusts the wallet address the app reports, and the public functions have no per-user rate
  limits yet. Both are on the roadmap.

## Status and roadmap

Working today: live scanning, snap recognition, lookalike checks, the devnet mirror market, share-sheet intake, the
Spotted feed, `.skr` names and Seeker badges, and the full redesign, all tested on an emulator and a OnePlus phone.

Next up:

- **Friends.** Follow people and see their spots in a Friends feed, next to a Global feed with trending tokens and
  profiles for every scanner.
- **Smarter buying.** Pick an amount and see exactly what you get before you sign, with the verdict summarised as
  trust bars.
- **Catch tray.** Everything you found while scanning stays in a tray, even after the camera moves on.
- **Wallet at a glance.** Total value up top, with each holding's 24h move and a mini chart.
- **Hardening.** Verified wallets on spots, rate limits, and a keep-alive for the hosted backend.

## Credits

- Market data provided by [CoinGecko](https://www.coingecko.com). On-chain data provided by
  [GeckoTerminal](https://www.geckoterminal.com).
- Built on the [Solana Mobile](https://solanamobile.com) Expo template, `@solana/kit` and Wallet UI.
- Licensed under the [Apache License 2.0](LICENSE).
