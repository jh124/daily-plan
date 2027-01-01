-- Separate progress table in the existing Daily Supabase project.
begin;
create table if not exists public.daily_plan_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  marks jsonb not null default '{}'::jsonb check (jsonb_typeof(marks) = 'object' and octet_length(marks::text) <= 1048576),
  updated_at timestamptz not null default now()
);
alter table public.daily_plan_progress enable row level security;
revoke all on public.daily_plan_progress from public, anon, authenticated;
create or replace function public.daily_plan_sync(changes jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare owner_id uuid := auth.uid(); saved public.daily_plan_progress;
begin
  if owner_id is null then raise exception 'Authentication required'; end if;
  if changes is null or jsonb_typeof(changes) <> 'object' or octet_length(changes::text) > 1048576 then raise exception 'Invalid progress data'; end if;
  if exists (select 1 from jsonb_each(changes) as item(k,v) where length(k)>512 or k !~ '^2027-[0-9]{2}-[0-9]{2}[|](ot|proverbs|psalm|nt|ames|run|workout):.+' or jsonb_typeof(v)<>'boolean') then raise exception 'Invalid progress item'; end if;
  if changes = '{}'::jsonb then
    select * into saved from public.daily_plan_progress where user_id=owner_id;
    return jsonb_build_object('marks',coalesce(saved.marks,'{}'::jsonb),'updated_at',saved.updated_at);
  end if;
  insert into public.daily_plan_progress as p(user_id,marks) values(owner_id,changes)
  on conflict (user_id) do update set marks=p.marks || excluded.marks, updated_at=now()
  returning * into saved;
  return jsonb_build_object('marks',saved.marks,'updated_at',saved.updated_at);
end $$;
revoke all on function public.daily_plan_sync(jsonb) from public, anon;
grant execute on function public.daily_plan_sync(jsonb) to authenticated;
commit;
