-- One-time launch reset. Run by hand, only after approval and a verified backup. NOT a migration.
-- KEEPS every account exactly as it is: the auth schema (e-mail, password, sign-ins) is never written.
-- EMPTIES everything the accounts own, then gives each one the same first profile and settings that signing up gives.
-- After it, every user confirms their age and goes through onboarding again.
--
-- A copy of every emptied row is first kept in the private schema launch_reset_backup, so reset_user_data_undo.sql can
-- put it back. Dropping that schema later is what makes the reset final.
-- All or nothing: any failed check rolls everything back. It refuses to run a second time while the copy exists.
-- Run it AFTER 20261221150000_age_consent_required.sql, so an old browser tab cannot write in between.
begin;
set local lock_timeout = '5s';

-- Count first (select count(*) from auth.users) and write that number here. Anything else stops the script.
select set_config('focusly.reset_expected_users', 'FILL_IN', true);

do $$
declare
  owned constant text[] := array[
    'public.profiles','public.user_settings','public.user_consents','public.subjects','public.tasks','public.study_blocks',
    'public.focus_sessions','public.study_schedule_items','public.study_reminders','public.study_reflections',
    'public.study_push_subscriptions','public.study_notification_deliveries','public.study_companion_preferences',
    'public.study_experience_preferences','public.weekly_ai_reports','public.progression_profiles',
    'public.progression_reward_events','public.user_achievements','public.user_challenges','public.user_city_buildings',
    'public.city_transactions','public.city_auto_events','public.city_v2_player','public.city_v2_session_targets',
    'public.city_v2_floors','public.city_v2_upgrades','private.ai_rate_usage','private.ai_plan_saves',
    'companion_private.study_companion_plan_saves',
    -- Left over from the first version of the app; only the production database has them.
    'public.ai_usage','public.planner_items','public.prayer_logs','public.prayer_preferences','public.push_subscriptions',
    'public.reminders','public.study_sessions','public.user_preferences',
    'focusly_legacy.profiles','focusly_legacy.subjects','focusly_legacy.tasks'];
  -- Rules and catalogs of the app, not user data.
  kept constant text[] := array['public.challenge_catalog','public.city_building_catalog','public.city_v2_config'];
  present regclass[]; other text; target regclass; copied bigint; total bigint; accounts bigint; before_auth text;
begin
  select count(*), md5(coalesce(string_agg(u.id::text || coalesce(u.email, '') || coalesce(u.encrypted_password, ''), '|' order by u.id), ''))
    into accounts, before_auth from auth.users u;
  if current_setting('focusly.reset_expected_users') <> accounts::text then
    raise exception 'Expected % accounts, found %. Nothing was changed.', current_setting('focusly.reset_expected_users'), accounts;
  end if;
  if to_regnamespace('launch_reset_backup') is not null then
    raise exception 'The reset already ran (schema launch_reset_backup exists). Nothing was changed.';
  end if;
  if to_regprocedure('private.require_age_consent()') is null then
    raise exception 'Apply age_consent_required first. Nothing was changed.';
  end if;

  select array_agg(to_regclass(t)) filter (where to_regclass(t) is not null) into present from unnest(owned) t;

  -- A table this file does not know about must be looked at by a person, never skipped quietly.
  select string_agg(c.oid::regclass::text, ', ') into other from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where c.relkind in ('r','p') and not (c.oid = any (present::oid[]))
      and not (n.nspname || '.' || c.relname = any (kept))
      and (n.nspname in ('public','private') or n.nspname like 'focusly%' or n.nspname like 'companion%'
        or exists (select 1 from pg_constraint k where k.conrelid = c.oid and k.contype = 'f'
          and k.confrelid = 'auth.users'::regclass and n.nspname <> 'auth'));
  if other is not null then raise exception 'Unknown tables: %. Nothing was changed.', other; end if;

  -- Stop writes, copy, compare the copy, then empty. No CASCADE on purpose: an unlisted dependent table stops it.
  execute 'lock table ' || array_to_string(present, ', ') || ' in access exclusive mode';
  execute 'create schema launch_reset_backup';
  execute 'revoke all on schema launch_reset_backup from public';
  foreach target in array present loop
    select n.nspname || '__' || c.relname into other from pg_class c join pg_namespace n on n.oid = c.relnamespace where c.oid = target;
    execute format('create table launch_reset_backup.%I as table %s', other, target);
    execute format('alter table launch_reset_backup.%I enable row level security', other);
    execute format('select (select count(*) from launch_reset_backup.%I), (select count(*) from %s)', other, target) into copied, total;
    if copied <> total then raise exception 'Copy of % is incomplete. Nothing was changed.', target; end if;
  end loop;
  execute 'truncate table ' || array_to_string(present, ', ');

  -- The same rows private.handle_new_auth_user() creates for a new account. Age is asked again for everybody.
  insert into public.profiles (id, display_name)
    select u.id, case when char_length(u.name) between 1 and 80 and u.name !~ '[[:cntrl:]]' then u.name end
    from (select id, btrim(left(coalesce(nullif(btrim(raw_user_meta_data->>'display_name'), ''),
      nullif(btrim(raw_user_meta_data->>'full_name'), ''), nullif(btrim(raw_user_meta_data->>'name'), '')), 80)) as name from auth.users) u;
  insert into public.user_settings (user_id) select id from auth.users;

  -- Prove the result before it is saved.
  foreach target in array present loop
    execute format('select count(*) from %s', target) into total;
    if total <> (case when target in ('public.profiles'::regclass, 'public.user_settings'::regclass) then accounts else 0 end) then
      raise exception '% has % rows after the reset. Nothing was changed.', target, total;
    end if;
  end loop;
  if exists (select 1 from public.profiles where onboarding_completed) then
    raise exception 'A profile still counts as onboarded. Nothing was changed.';
  end if;
  if before_auth is distinct from (select md5(coalesce(string_agg(u.id::text || coalesce(u.email, '') || coalesce(u.encrypted_password, ''), '|' order by u.id), '')) from auth.users u) then
    raise exception 'Accounts changed during the reset. Nothing was changed.';
  end if;
end;
$$;
commit;
