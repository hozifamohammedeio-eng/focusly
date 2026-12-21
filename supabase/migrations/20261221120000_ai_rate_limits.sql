-- Per-user limits for every AI feature (companion, weekly planner, weekly report).
-- Additive: one private table and one function. Apply BEFORE deploying app or function code that calls it:
-- the callers refuse AI requests when this function is missing.
begin;

create schema if not exists private;

create table private.ai_rate_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  feature text not null check (feature in ('companion','planner','weekly_report')),
  day date not null,
  day_count integer not null default 0,
  window_start timestamptz not null default now(),
  window_count integer not null default 0,
  primary key (user_id, feature, day)
);
alter table private.ai_rate_usage enable row level security; -- no policies: only the function below touches it
revoke all on private.ai_rate_usage from public, anon, authenticated;

-- Counts one request for the signed-in user and says whether it is allowed. A refused request is not counted.
-- The day is the UTC calendar day. The limits live here so a client cannot choose them.
create function public.consume_ai_quota(p_feature text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid := auth.uid();
  today date := (now() at time zone 'utc')::date;
  day_limit integer;
  minute_limit integer;
  usage private.ai_rate_usage;
  fresh_window boolean;
begin
  if owner_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  case p_feature
    when 'companion' then day_limit := 50; minute_limit := 8;
    when 'planner' then day_limit := 10; minute_limit := 3;
    when 'weekly_report' then day_limit := 5; minute_limit := 2;
    else raise exception 'Unknown AI feature' using errcode = '22023';
  end case;

  insert into private.ai_rate_usage(user_id, feature, day) values (owner_id, p_feature, today)
    on conflict (user_id, feature, day) do nothing;
  select * into usage from private.ai_rate_usage
    where user_id = owner_id and feature = p_feature and day = today for update;

  if usage.day_count >= day_limit then
    return jsonb_build_object('allowed', false, 'reason', 'day', 'limit', day_limit);
  end if;
  fresh_window := usage.window_start <= now() - interval '60 seconds';
  if not fresh_window and usage.window_count >= minute_limit then
    return jsonb_build_object('allowed', false, 'reason', 'minute', 'limit', minute_limit);
  end if;

  update private.ai_rate_usage set
    day_count = day_count + 1,
    window_start = case when fresh_window then now() else window_start end,
    window_count = case when fresh_window then 1 else window_count + 1 end
    where user_id = owner_id and feature = p_feature and day = today;

  -- Keep no more than 30 days of counters.
  delete from private.ai_rate_usage where user_id = owner_id and day < today - 30;

  return jsonb_build_object('allowed', true, 'remaining', day_limit - usage.day_count - 1);
end;
$$;
revoke all on function public.consume_ai_quota(text) from public, anon;
grant execute on function public.consume_ai_quota(text) to authenticated;

commit;
