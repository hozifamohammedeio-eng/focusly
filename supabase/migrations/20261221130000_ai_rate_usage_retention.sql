-- Deletes AI request counters once they are 30 days old, for every user (the privacy page promises this).
-- consume_ai_quota only tidies the caller's own rows when they use AI again, which never happens for a user who stops.
begin;

create function private.purge_ai_rate_usage()
returns integer language plpgsql security definer set search_path = '' as $$
declare removed integer;
begin
  delete from private.ai_rate_usage where day <= (now() at time zone 'utc')::date - 30;
  get diagnostics removed = row_count;
  return removed;
end;
$$;
revoke all on function private.purge_ai_rate_usage() from public, anon, authenticated;

-- Every day at 03:15 UTC. Skipped where pg_cron is not installed (the in-memory test database).
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('focusly-ai-usage-retention', '15 3 * * *', 'select private.purge_ai_rate_usage()');
  end if;
end;
$$;

commit;
