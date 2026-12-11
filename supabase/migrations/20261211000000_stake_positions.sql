-- One row per stake. The amounts live on chain, in escrow accounts derived from the id, so a row whose
-- transaction was never signed simply has no position. Only the Edge Function reads or writes it.
create table public.stake_positions (
  id text primary key,
  wallet text not null,
  mint text not null,
  coin_id text,
  solana_mint text,
  symbol text not null,
  name text not null,
  lamports bigint not null,
  created_at timestamptz not null default now()
);
create index stake_positions_wallet on public.stake_positions (wallet, created_at desc);

alter table public.stake_positions enable row level security;
revoke all on public.stake_positions from anon, authenticated;
grant select, insert on public.stake_positions to service_role;
