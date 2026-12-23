-- Step 2 of 2: nobody can create, change or delete their data before confirming age. Apply only AFTER the app with the
-- /consent page is deployed, otherwise existing users are blocked with no way to accept.
-- Triggers (not only RLS) so that writes made inside SECURITY DEFINER functions are covered too. Server jobs and the
-- auth service have no auth.uid() and are not affected.
begin;

create function private.require_age_consent()
returns trigger language plpgsql security definer set search_path = '' as $$
declare owner_id uuid := auth.uid();
begin
  if owner_id is not null and not exists (select 1 from public.user_consents where user_id = owner_id) then
    raise exception 'Age confirmation required' using errcode = '42501';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;
revoke all on function private.require_age_consent() from public, anon, authenticated;

do $$
declare target text;
begin
  foreach target in array array[
    'public.profiles','public.user_settings','public.subjects','public.tasks','public.study_blocks','public.focus_sessions',
    'public.study_companion_preferences','public.study_reminders','public.study_push_subscriptions','public.study_schedule_items',
    'public.study_reflections','public.study_experience_preferences','public.progression_profiles','public.progression_reward_events',
    'public.user_achievements','public.user_challenges','public.user_city_buildings','public.city_transactions',
    'public.city_auto_events','public.weekly_ai_reports','private.ai_rate_usage','private.ai_plan_saves',
    'companion_private.study_companion_plan_saves',
    -- Created by a later migration, so skipped the first time; listed for when this file is run again after its rollback.
    'public.city_v2_player','public.city_v2_session_targets','public.city_v2_floors','public.city_v2_upgrades']
  loop
    if to_regclass(target) is not null then
      execute format('create trigger require_age_consent before insert or update or delete on %s for each row execute function private.require_age_consent()', target);
    end if;
  end loop;
end;
$$;

commit;
