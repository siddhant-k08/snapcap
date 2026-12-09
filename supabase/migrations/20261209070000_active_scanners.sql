-- Who has spotted the most in the last 24 hours, to suggest people to follow. Verified spots only, so the wallets
-- listed have proved they own their address.
create view public.active_scanners_24h with (security_invoker = true) as
select wallet, count(*) as spots
from public.scans
where verified
  and wallet is not null
  and created_at > now() - interval '24 hours'
group by wallet
order by spots desc, max(created_at) desc
limit 20;

grant select on public.active_scanners_24h to anon, authenticated;
