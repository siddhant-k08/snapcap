create table public.seeker_cache (
  wallet text primary key,
  sgt boolean not null,
  skr text,
  checked_at timestamptz not null default now()
);

-- No policies: only the Edge Function (service role) can read or write.
alter table public.seeker_cache enable row level security;
revoke all on public.seeker_cache from anon, authenticated;
grant select, insert, update on public.seeker_cache to service_role;
