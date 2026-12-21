
alter table public.study_schedule_items
  drop constraint if exists study_schedule_items_subject_owner_fk;

alter table public.study_schedule_items
  add constraint study_schedule_items_subject_owner_fk
  foreign key (subject_id, user_id)
  references public.subjects(id, user_id);

create or replace function public.remove_subject(p_id uuid)
returns boolean
language plpgsql
set search_path to ''
as $function$
declare
  owner_id uuid := auth.uid();
  used boolean;
begin
  if owner_id is null then
    raise exception 'Authentication required' using errcode='42501';
  end if;

  perform 1
  from public.subjects
  where id = p_id and user_id = owner_id
  for update;

  if not found then
    raise exception 'Subject unavailable' using errcode='P0002';
  end if;

  used :=
    exists(select 1 from public.tasks where subject_id = p_id and user_id = owner_id)
    or exists(select 1 from public.study_blocks where subject_id = p_id and user_id = owner_id)
    or exists(select 1 from public.focus_sessions where subject_id = p_id and user_id = owner_id)
    or exists(select 1 from public.study_schedule_items where subject_id = p_id and user_id = owner_id);

  if used then
    update public.subjects
    set archived_at = now()
    where id = p_id and user_id = owner_id;
  else
    delete from public.subjects
    where id = p_id and user_id = owner_id;
  end if;

  return used;
end;
$function$;
