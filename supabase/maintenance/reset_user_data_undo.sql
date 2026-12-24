-- Puts back what reset_user_data.sql emptied. Run by hand, only after approval. NOT a migration.
-- It REPLACES the current data: anything users did after the reset is lost. So it is only for the first minutes.
-- Accounts created after the reset keep working and start from the first profile again; accounts deleted since are skipped.
-- The copy (schema launch_reset_backup) stays. All or nothing.
begin;
set local lock_timeout = '5s';
-- No triggers while loading: rows return exactly as they were, and no reward or city rule runs again.
set local session_replication_role = replica;

do $$
declare source record; columns text; owner_column text; targets text; total bigint; expected bigint;
begin
  if to_regnamespace('launch_reset_backup') is null then raise exception 'No copy to restore from. Nothing was changed.'; end if;
  select string_agg(format('%I.%I', split_part(c.relname, '__', 1), split_part(c.relname, '__', 2)), ', ') into targets
    from pg_class c where c.relnamespace = 'launch_reset_backup'::regnamespace and c.relkind = 'r';
  execute 'lock table ' || targets || ' in access exclusive mode';
  execute 'truncate table ' || targets;
  for source in
    select c.oid, c.relname, format('%I.%I', split_part(c.relname, '__', 1), split_part(c.relname, '__', 2))::regclass as target
    from pg_class c where c.relnamespace = 'launch_reset_backup'::regnamespace and c.relkind = 'r'
  loop
    select string_agg(quote_ident(a.attname), ', ' order by a.attnum), max(case when a.attname = 'user_id' then 'user_id' end)
      into columns, owner_column from pg_attribute a join pg_attribute t on t.attrelid = source.target and t.attname = a.attname
      and not t.attisdropped and t.attgenerated = '' where a.attrelid = source.oid and a.attnum > 0 and not a.attisdropped;
    owner_column := coalesce(owner_column, 'id'); -- the profiles tables are keyed by the account itself
    execute format('insert into %s (%s) select %s from launch_reset_backup.%I s where exists (select 1 from auth.users u where u.id = s.%I)',
      source.target, columns, columns, source.relname, owner_column);
    get diagnostics total = row_count;
    execute format('select count(*) from launch_reset_backup.%I s where exists (select 1 from auth.users u where u.id = s.%I)', source.relname, owner_column) into expected;
    if total <> expected then raise exception '% was not fully restored. Nothing was changed.', source.target; end if;
  end loop;
  insert into public.profiles (id) select id from auth.users on conflict do nothing;
  insert into public.user_settings (user_id) select id from auth.users on conflict do nothing;
end;
$$;
commit;
