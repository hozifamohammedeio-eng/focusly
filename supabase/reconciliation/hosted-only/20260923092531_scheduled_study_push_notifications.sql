
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

do $$
begin
  if not exists (
    select 1
    from vault.secrets
    where name = 'focusly_notification_cron_secret'
  ) then
    perform vault.create_secret(
      encode(extensions.gen_random_bytes(32), 'hex'),
      'focusly_notification_cron_secret',
      'Secret used by Focusly scheduled notification cron'
    );
  end if;
end
$$;

create or replace function public.focusly_get_notification_cron_secret()
returns text
language sql
security definer
set search_path = ''
as $$
  select decrypted_secret
  from vault.decrypted_secrets
  where name = 'focusly_notification_cron_secret'
  order by created_at desc
  limit 1
$$;

revoke all on function public.focusly_get_notification_cron_secret()
from public, anon, authenticated;

grant execute on function public.focusly_get_notification_cron_secret()
to service_role;

create or replace function public.focusly_due_study_notifications(
  p_now timestamptz default now()
)
returns table(
  user_id uuid,
  schedule_item_id uuid,
  subscription_id uuid,
  occurrence_at timestamptz,
  reminder_at timestamptz,
  remind_before_minutes integer,
  title text,
  kind text,
  endpoint text,
  p256dh text,
  auth text,
  locale text
)
language sql
security invoker
set search_path = ''
as $$
  with candidates as (
    select
      s.user_id,
      s.id as schedule_item_id,
      ps.id as subscription_id,
      (
        (
          (
            timezone(s.time_zone, p_now)::date
            + gs.offset_days
          )
          + s.local_time
        )
        at time zone s.time_zone
      ) as occurrence_at,
      s.remind_before_minutes,
      s.title,
      s.kind,
      ps.endpoint,
      ps.p256dh,
      ps.auth,
      coalesce(us.locale::text, 'en') as locale
    from public.study_schedule_items s
    join public.study_push_subscriptions ps
      on ps.user_id = s.user_id
    left join public.user_settings us
      on us.user_id = s.user_id
    cross join generate_series(0, 7) as gs(offset_days)
    where s.enabled = true
      and s.notifications_enabled = true
      and s.local_time is not null
      and s.remind_before_minutes is not null
      and extract(
        dow from (
          timezone(s.time_zone, p_now)::date
          + gs.offset_days
        )
      )::integer = s.weekday
  ),
  due as (
    select
      c.*,
      c.occurrence_at
        - make_interval(mins => c.remind_before_minutes)
        as reminder_at
    from candidates c
  )
  select
    d.user_id,
    d.schedule_item_id,
    d.subscription_id,
    d.occurrence_at,
    d.reminder_at,
    d.remind_before_minutes,
    d.title,
    d.kind,
    d.endpoint,
    d.p256dh,
    d.auth,
    d.locale
  from due d
  where d.reminder_at > p_now - interval '2 minutes'
    and d.reminder_at <= p_now + interval '30 seconds'
    and not exists (
      select 1
      from public.study_notification_deliveries sent
      where sent.schedule_item_id = d.schedule_item_id
        and sent.subscription_id = d.subscription_id
        and sent.occurrence_at = d.occurrence_at
    )
$$;

revoke all on function public.focusly_due_study_notifications(timestamptz)
from public, anon, authenticated;

grant execute on function public.focusly_due_study_notifications(timestamptz)
to service_role;

select cron.unschedule(jobid)
from cron.job
where jobname = 'focusly-study-notifications';

select cron.schedule(
  'focusly-study-notifications',
  '* * * * *',
  $cron$
    select net.http_post(
      url := 'https://lxlpnynpatnsfvvvxwwx.supabase.co/functions/v1/send-scheduled-push',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-focusly-cron-secret',
        (
          select decrypted_secret
          from vault.decrypted_secrets
          where name = 'focusly_notification_cron_secret'
          order by created_at desc
          limit 1
        )
      ),
      body := jsonb_build_object(
        'triggered_at',
        now()
      ),
      timeout_milliseconds := 10000
    );
  $cron$
);
