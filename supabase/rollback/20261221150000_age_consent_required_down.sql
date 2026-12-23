-- Rollback of 20261221150000_age_consent_required.sql. Run by hand, only after approval. Not a migration.
-- Use it BEFORE putting an app version without the /consent page back online: that version cannot ask for the
-- confirmation, so accounts that have not confirmed would be unable to save anything.
-- Removes only the rule that refuses writes (one trigger per table, and its function). No table and no row is touched:
-- public.user_consents, its records and accept_age_consent() stay.
-- To bring the rule back: deploy the app with /consent first, then run 20261221150000_age_consent_required.sql again.
-- Safe to run twice. All or nothing: if a table is busy for 5 seconds it stops and changes nothing; run it again.
begin;
set local lock_timeout = '5s';

do $$
declare gate record;
begin
  -- Found by the function they call, so tables added later (city_v2_*) are covered too.
  for gate in
    select t.tgname, t.tgrelid::regclass as target from pg_catalog.pg_trigger t
    where t.tgfoid = to_regprocedure('private.require_age_consent()') and not t.tgisinternal
    order by t.tgrelid::regclass::text
  loop
    execute format('drop trigger %I on %s', gate.tgname, gate.target);
  end loop;
end;
$$;

-- No CASCADE on purpose: if anything still uses it, the whole rollback stops. It must go, or the migration cannot run again.
drop function if exists private.require_age_consent();
commit;
