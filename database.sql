-- Run only in a dedicated Rollcall demo project, before loading the directory.
create table if not exists public.rollcall_schools (
  dbn text primary key,
  school_name text not null,
  borough text not null,
  total_students integer not null check (total_students >= 0)
);
alter table public.rollcall_schools enable row level security;
revoke all on public.rollcall_schools from public;
-- Only Supabase has the anon and authenticated roles.
do $$
begin
  if exists (select from pg_roles where rolname = 'anon')
     and exists (select from pg_roles where rolname = 'authenticated') then
    revoke all on public.rollcall_schools from anon, authenticated;
    grant select on public.rollcall_schools to anon, authenticated;
    drop policy if exists directory_read on public.rollcall_schools;
    create policy directory_read on public.rollcall_schools for select to anon, authenticated using (true);
  elsif exists (select from pg_roles where rolname = 'rollcall_reader') then
    grant select on public.rollcall_schools to rollcall_reader;
    drop policy if exists directory_read on public.rollcall_schools;
    create policy directory_read on public.rollcall_schools for select to rollcall_reader using (true);
  end if;
end $$;
