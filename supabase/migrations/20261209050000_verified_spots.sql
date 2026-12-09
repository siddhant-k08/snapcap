-- Sign In With Solana payloads waiting to be signed. Only the session function touches them.
create table public.siws_nonces (
  nonce text primary key,
  payload jsonb not null,
  expires_at timestamptz not null
);
alter table public.siws_nonces enable row level security;
revoke all on public.siws_nonces from anon, authenticated;
grant select, insert, delete on public.siws_nonces to service_role;

-- Spots are now posted only through the spot function, which checks the wallet's session.
-- Rows from before this change keep verified = false.
alter table public.scans add column verified boolean not null default false;
drop policy "anyone can add a scan" on public.scans;
revoke insert on public.scans from anon, authenticated;
grant insert on public.scans to service_role;
