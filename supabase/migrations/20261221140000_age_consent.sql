-- Age / guardian confirmation: where and when it was given. Step 1 of 2: apply this, then deploy the app, then apply
-- 20261221150000_age_consent_required.sql. Additive; nothing is refused by this file.
begin;

create table public.user_consents (
  user_id uuid primary key references auth.users(id) on delete cascade,
  age_confirmed_at timestamptz not null default now()
);
alter table public.user_consents enable row level security;
revoke all on public.user_consents from public, anon, authenticated;
grant select on public.user_consents to authenticated;
create policy user_consents_read_own on public.user_consents for select to authenticated using ((select auth.uid()) = user_id);

-- The only way a signed-in user can record it; the time is the server's.
create function public.accept_age_consent()
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid := auth.uid();
  accepted timestamptz;
begin
  if owner_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  insert into public.user_consents(user_id) values (owner_id) on conflict (user_id) do nothing;
  select age_confirmed_at into accepted from public.user_consents where user_id = owner_id;
  return accepted;
end;
$$;
revoke all on function public.accept_age_consent() from public, anon;
grant execute on function public.accept_age_consent() to authenticated;

-- New accounts: record the box ticked on the e-mail sign-up form, and take the display name from the provider
-- (Google sends full_name / name, not display_name). Google accounts have no tick and confirm inside the app.
create or replace function private.handle_new_auth_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare display_name text := btrim(left(coalesce(
  nullif(btrim(new.raw_user_meta_data->>'display_name'), ''),
  nullif(btrim(new.raw_user_meta_data->>'full_name'), ''),
  nullif(btrim(new.raw_user_meta_data->>'name'), '')), 80));
begin
  -- Metadata is only an initial display name and a self-declaration, never an authorization source.
  if display_name is null or char_length(display_name) not between 1 and 80 or display_name ~ '[[:cntrl:]]' then display_name := null; end if;
  insert into public.profiles (id, display_name) values (new.id, display_name);
  insert into public.user_settings (user_id) values (new.id);
  if new.raw_user_meta_data->>'age_consent' = 'true' then
    insert into public.user_consents (user_id) values (new.id);
  end if;
  return new;
end;
$$;
revoke all on function private.handle_new_auth_user() from public, anon, authenticated;

commit;
