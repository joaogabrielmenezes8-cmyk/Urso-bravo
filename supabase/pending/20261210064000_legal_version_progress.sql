begin;
-- Additive only. Legacy progress has no version provenance and must not be backfilled.
create table public.student_legal_version_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  version_id uuid not null references public.legal_provision_versions(id),
  study_status text not null default 'not_started'
    check (study_status in ('not_started','reading','studied','review')),
  last_read_at timestamptz,
  studied_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, version_id)
);
alter table public.student_legal_version_progress enable row level security;
revoke all on public.student_legal_version_progress from public, anon, authenticated;
grant select, delete on public.student_legal_version_progress to authenticated;
grant insert (user_id,version_id,study_status,last_read_at,studied_at)
  on public.student_legal_version_progress to authenticated;
grant update (study_status,last_read_at,studied_at)
  on public.student_legal_version_progress to authenticated;
create function private.touch_legal_version_progress()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function private.touch_legal_version_progress() from public, anon;
create trigger touch_legal_version_progress before update on public.student_legal_version_progress
for each row execute function private.touch_legal_version_progress();
create policy own_version_progress_read on public.student_legal_version_progress
for select to authenticated using (user_id=(select auth.uid()) and exists
  (select from public.legal_provision_versions v where v.id=version_id));
create policy own_version_progress_insert on public.student_legal_version_progress
for insert to authenticated with check (user_id=(select auth.uid()) and exists
  (select from public.legal_provision_versions v where v.id=version_id and not v.revoked));
create policy own_version_progress_update on public.student_legal_version_progress
for update to authenticated using (user_id=(select auth.uid()) and exists
  (select from public.legal_provision_versions v where v.id=version_id and not v.revoked))
with check (user_id=(select auth.uid()) and exists
  (select from public.legal_provision_versions v where v.id=version_id and not v.revoked));
create policy own_version_progress_delete on public.student_legal_version_progress
for delete to authenticated using (user_id=(select auth.uid()));
commit;
