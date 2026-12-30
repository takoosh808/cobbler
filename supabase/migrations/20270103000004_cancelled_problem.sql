alter table public.cancelled_jobs add column problem_id uuid references public.problems (id) on delete cascade;

update public.cancelled_jobs
set problem_id = jobs.problem_id
from public.jobs
where jobs.business_id = cancelled_jobs.business_id
  and jobs.cancelled_at = cancelled_jobs.cancelled_at
  and jobs.state = 'cancelled';

create index cancelled_jobs_problem_idx on public.cancelled_jobs (problem_id);

create or replace function public.record_cancelled_work()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.cancelled_jobs (business_id, problem_id, title, cancelled_at)
  values (new.business_id, new.problem_id, new.title, new.cancelled_at);
  return null;
end;
$$;

notify pgrst, 'reload schema';
