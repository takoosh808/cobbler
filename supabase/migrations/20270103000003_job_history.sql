alter table public.jobs add column title text;

alter table public.completed_jobs add column title text;

update public.jobs
set title = problems.title
from public.problems
where problems.id = jobs.problem_id;

update public.completed_jobs
set title = problems.title
from public.problems
where problems.id = completed_jobs.problem_id;

alter table public.jobs alter column title set not null;

alter table public.jobs alter column title set statistics 0;

alter table public.completed_jobs alter column title set not null;

create function public.snapshot_job_title()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select title into new.title from public.problems where id = new.problem_id;
  return new;
end;
$$;

create trigger jobs_snapshot_title
  before insert on public.jobs
  for each row execute function public.snapshot_job_title();

create function public.snapshot_completed_title()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select title into new.title from public.jobs where problem_id = new.problem_id and state <> 'cancelled';
  return new;
end;
$$;

create trigger completed_jobs_snapshot_title
  before insert on public.completed_jobs
  for each row execute function public.snapshot_completed_title();

create table public.cancelled_jobs (
  id uuid primary key default gen_random_uuid(),
  ordinal bigint generated always as identity unique,
  business_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  cancelled_at timestamptz not null
);

create index cancelled_jobs_business_idx on public.cancelled_jobs (business_id, ordinal desc);

alter table public.cancelled_jobs enable row level security;

revoke all on table public.cancelled_jobs from public, anon, authenticated;

grant select on table public.cancelled_jobs to authenticated;

create policy cancelled_jobs_select_signed_in on public.cancelled_jobs
  for select to authenticated
  using ((select public.has_account()));

insert into public.cancelled_jobs (business_id, title, cancelled_at)
select business_id, title, cancelled_at
from public.jobs
where state = 'cancelled' and revision > 0
order by cancelled_at;

create function public.record_cancelled_work()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.cancelled_jobs (business_id, title, cancelled_at)
  values (new.business_id, new.title, new.cancelled_at);
  return null;
end;
$$;

create trigger jobs_record_cancelled_work
  after update of state on public.jobs
  for each row
  when (new.state = 'cancelled' and old.state <> 'cancelled' and new.revision > 0)
  execute function public.record_cancelled_work();

revoke execute on function
  public.snapshot_job_title(),
  public.snapshot_completed_title(),
  public.record_cancelled_work()
from public, anon, authenticated;

notify pgrst, 'reload schema';
