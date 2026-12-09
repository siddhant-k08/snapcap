-- The ten tokens spotted by the most different wallets in the last 24 hours, one row each, using the token's
-- latest spot for its name and image. Counting wallets, not scans, so one person cannot push a ticker up by
-- repeating it. Only verified spots count: a wallet has to prove it owns its address to be counted.
create view public.trending_24h with (security_invoker = true) as
with recent as (
  select *, coalesce(coin_id, solana_mint) as token
  from public.scans
  where verified
    and wallet is not null
    and created_at > now() - interval '24 hours'
    and coalesce(coin_id, solana_mint) is not null
),
counted as (
  select token, count(distinct wallet) as spotters, max(id) as latest
  from recent
  group by token
)
select s.id, s.wallet, s.kind, s.query, s.symbol, s.name, s.coin_id, s.solana_mint, s.image, s.created_at,
       s.verified, c.spotters
from counted c
join public.scans s on s.id = c.latest
order by c.spotters desc, s.created_at desc
limit 10;

grant select on public.trending_24h to anon, authenticated;
