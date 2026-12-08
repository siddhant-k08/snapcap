-- Which real asset each devnet mirror mint stands for.
create table public.mirror_mints (
  mint text primary key,
  asset_key text not null unique,
  coin_id text,
  solana_mint text,
  symbol text not null,
  name text not null,
  created_at timestamptz not null default now()
);

-- Public facts, readable by the app; only the Edge Function (service role) writes.
alter table public.mirror_mints enable row level security;
create policy "mirror mints are public" on public.mirror_mints for select to anon, authenticated using (true);
revoke insert, update, delete on public.mirror_mints from anon, authenticated;
grant select, insert on public.mirror_mints to service_role;
