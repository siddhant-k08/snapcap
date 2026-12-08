create table public.vision_cache (
  hash text primary key,
  result jsonb not null,
  created_at timestamptz not null default now()
);

-- No policies: only the Edge Function (service role) can read or write.
alter table public.vision_cache enable row level security;
revoke all on public.vision_cache from anon, authenticated;
grant select, insert, update on public.vision_cache to service_role;
