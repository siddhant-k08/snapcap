create table public.faucet_claims (
  address text primary key,
  created_at timestamptz not null default now()
);

-- No policies: only the Edge Function (service role) can read or write.
alter table public.faucet_claims enable row level security;
revoke all on public.faucet_claims from anon, authenticated;
grant select, insert, delete on public.faucet_claims to service_role;
