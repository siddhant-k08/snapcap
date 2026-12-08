create table public.cg_cache (
  key text primary key,
  body text not null,
  expires_at timestamptz not null
);

-- No policies: only the Edge Function (service role) can read or write.
alter table public.cg_cache enable row level security;
revoke all on public.cg_cache from anon, authenticated;
grant select, insert, update, delete on public.cg_cache to service_role;
