-- OPTIONAL, run by hand, only after approval: give back the coins spent on city v2 upgrades.
-- Each purchase is marked refunded, so running this twice pays once. The purchase history is kept.
begin;
with refunded as (
  update public.city_v2_upgrades set refunded_at = clock_timestamp() where refunded_at is null returning user_id, coins
), totals as (select user_id, sum(coins) as coins from refunded group by user_id)
update public.progression_profiles p set coins = p.coins + t.coins, updated_at = clock_timestamp()
from totals t where p.user_id = t.user_id;
commit;
