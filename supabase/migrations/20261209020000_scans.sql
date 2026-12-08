-- The public Spotted feed: what people scanned and which market it resolved to.
create table public.scans (
  id bigint generated always as identity primary key,
  wallet text check (wallet is null or wallet ~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$'),
  kind text not null check (kind in ('address', 'asset', 'name', 'ticker')),
  query text not null check (char_length(query) between 1 and 64),
  symbol text not null check (char_length(symbol) between 1 and 16),
  name text not null check (char_length(name) between 1 and 64),
  coin_id text check (coin_id is null or coin_id ~ '^[a-z0-9_-]{1,100}$'),
  solana_mint text check (solana_mint is null or solana_mint ~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$'),
  image text check (image is null or (image like 'https://coin-images.coingecko.com/%' and char_length(image) <= 300)),
  created_at timestamptz not null default now()
);

create index scans_created_at on public.scans (created_at desc);

-- Anyone may read the feed and add to it; nobody may change or delete rows.
alter table public.scans enable row level security;
create policy "scans are public" on public.scans for select to anon, authenticated using (true);
create policy "anyone can add a scan" on public.scans for insert to anon, authenticated with check (true);
revoke all on public.scans from anon, authenticated;
grant select on public.scans to anon, authenticated;
grant insert (wallet, kind, query, symbol, name, coin_id, solana_mint, image) on public.scans to anon, authenticated;
