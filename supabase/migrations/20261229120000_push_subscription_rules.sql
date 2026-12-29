-- Push notification rules: supported browser push services, devices per user, and a limit on test notifications.
-- Additive. Apply BEFORE deploying `send-test-push`: that function refuses to send when consume_push_test_quota is missing.
-- Undo with supabase/rollback/20261229120000_push_subscription_rules_down.sql.
begin;

create schema if not exists private;

-- The push services of Chrome (FCM), Firefox (Mozilla autopush), Safari (Apple) and Edge (WNS).
-- Keep in step with supabase/functions/_shared/push-endpoint.ts.
create or replace function private.push_endpoint_supported(p_endpoint text)
returns boolean language sql immutable set search_path = '' as $$
  select coalesce(
    char_length(p_endpoint) <= 4096
    and p_endpoint ~ '^https://(fcm[.]googleapis[.]com|(updates[.])?push[.]services[.]mozilla[.]com|([a-z0-9]([a-z0-9-]*[a-z0-9])?[.])+push[.]apple[.]com|([a-z0-9]([a-z0-9-]*[a-z0-9])?[.])+notify[.]windows[.]com)/[!-~]+$'
    and p_endpoint !~ '[\\#]',
    false)
$$;
revoke all on function private.push_endpoint_supported(text) from public, anon, authenticated;

-- A new device is accepted up to 10 per user. Rows that already exist are never touched, and refreshing a known
-- device is always possible. Covers the RPC and direct table writes alike.
create or replace function private.check_push_subscription()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not private.push_endpoint_supported(new.endpoint) then
    raise exception 'Unsupported push service' using errcode = '23514';
  end if;
  if tg_op = 'INSERT' then
    perform pg_advisory_xact_lock(hashtextextended('push-devices:' || new.user_id::text, 0));
    if not exists (select 1 from public.study_push_subscriptions where endpoint = new.endpoint)
      and (select count(*) from public.study_push_subscriptions where user_id = new.user_id) >= 10 then
      raise exception 'push_device_limit' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.check_push_subscription() from public, anon, authenticated;

-- The table comes from the hosted-only history, so a database built from this folder alone may not have it.
do $$
begin
  if to_regclass('public.study_push_subscriptions') is not null then
    drop trigger if exists check_push_subscription on public.study_push_subscriptions;
    create trigger check_push_subscription before insert or update of endpoint, user_id
      on public.study_push_subscriptions for each row execute function private.check_push_subscription();
  end if;
end;
$$;

create or replace function public.claim_study_push_subscription(
  p_endpoint text,
  p_p256dh text,
  p_auth text,
  p_user_agent text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  result_id uuid;
begin
  if owner_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_endpoint is null or char_length(p_endpoint) < 16 or char_length(p_endpoint) > 4096
    or p_p256dh is null or char_length(p_p256dh) < 16 or char_length(p_p256dh) > 512
    or p_auth is null or char_length(p_auth) < 8 or char_length(p_auth) > 512
    or (p_user_agent is not null and char_length(p_user_agent) > 1000)
  then
    raise exception 'Invalid push subscription' using errcode = '22023';
  end if;

  if not private.push_endpoint_supported(p_endpoint) then
    raise exception 'Unsupported push service' using errcode = '23514';
  end if;

  insert into public.study_push_subscriptions(user_id, endpoint, p256dh, auth, user_agent)
  values (owner_id, p_endpoint, p_p256dh, p_auth, nullif(p_user_agent, ''))
  on conflict (endpoint) do update
    set p256dh = excluded.p256dh,
        auth = excluded.auth,
        user_agent = excluded.user_agent,
        updated_at = now()
    where study_push_subscriptions.user_id = owner_id
  returning id into result_id;

  if result_id is null then
    raise exception 'Subscription endpoint unavailable' using errcode = '42501';
  end if;

  return result_id;
end;
$$;
revoke all on function public.claim_study_push_subscription(text, text, text, text) from public, anon;
grant execute on function public.claim_study_push_subscription(text, text, text, text) to authenticated;

-- One row per user: 3 test notifications a minute, 20 a day (UTC). A refused request is not counted.
create table if not exists private.push_test_usage (
  user_id uuid primary key references auth.users(id) on delete cascade,
  day date not null,
  day_count integer not null default 0,
  window_start timestamptz not null default now(),
  window_count integer not null default 0
);
alter table private.push_test_usage enable row level security; -- no policies: only the function below touches it
revoke all on private.push_test_usage from public, anon, authenticated;

create or replace function public.consume_push_test_quota()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid := auth.uid();
  today date := (now() at time zone 'utc')::date;
  usage private.push_test_usage;
  fresh_window boolean;
begin
  if owner_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  insert into private.push_test_usage(user_id, day) values (owner_id, today) on conflict (user_id) do nothing;
  select * into usage from private.push_test_usage where user_id = owner_id for update;

  if usage.day = today and usage.day_count >= 20 then
    return jsonb_build_object('allowed', false, 'reason', 'day');
  end if;
  fresh_window := usage.window_start <= now() - interval '60 seconds';
  if not fresh_window and usage.window_count >= 3 then
    return jsonb_build_object('allowed', false, 'reason', 'minute');
  end if;

  update private.push_test_usage set
    day = today,
    day_count = case when usage.day = today then usage.day_count + 1 else 1 end,
    window_start = case when fresh_window then now() else usage.window_start end,
    window_count = case when fresh_window then 1 else usage.window_count + 1 end
    where user_id = owner_id;
  return jsonb_build_object('allowed', true);
end;
$$;
revoke all on function public.consume_push_test_quota() from public, anon;
grant execute on function public.consume_push_test_quota() to authenticated;

commit;
