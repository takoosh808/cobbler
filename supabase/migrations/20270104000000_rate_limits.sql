create function public.lock_rate_limit(account uuid, action text)
returns void
language sql
set search_path = ''
as $$
  select pg_advisory_xact_lock(hashtextextended(action || ':' || account::text, 0));
$$;

create index problems_business_recent_idx on public.problems (business_id, created_at);

create index applications_developer_recent_idx on public.applications (developer_id, created_at);

create index jobs_business_recent_idx on public.jobs (business_id, picked_at);

create function public.limit_problem_posting()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.lock_rate_limit(new.business_id, 'post');

  if (
    select count(*) from public.problems
    where business_id = new.business_id and created_at > now() - interval '24 hours'
  ) > 30 then
    raise sqlstate 'PT429' using message = 'you can post 30 problems in 24 hours';
  end if;

  return null;
end;
$$;

create trigger problems_within_rate_limit
  after insert on public.problems
  for each row
  when (auth.uid() is not null)
  execute function public.limit_problem_posting();

create function public.limit_applying()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.lock_rate_limit(new.developer_id, 'apply');

  if (
    select count(*) from public.applications
    where developer_id = new.developer_id and created_at > now() - interval '24 hours'
  ) > 30 then
    raise sqlstate 'PT429' using message = 'you can send 30 applications in 24 hours';
  end if;

  return null;
end;
$$;

create trigger applications_within_rate_limit
  after insert on public.applications
  for each row
  when (auth.uid() is not null)
  execute function public.limit_applying();

create function public.limit_picking()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.lock_rate_limit(new.business_id, 'pick');

  if (
    select count(*) from public.jobs
    where problem_id = new.problem_id and picked_at > now() - interval '24 hours'
  ) > 3 then
    raise sqlstate 'PT429' using message = 'you can pick 3 times for one problem in 24 hours';
  end if;

  if (
    select count(*) from public.jobs
    where business_id = new.business_id and picked_at > now() - interval '24 hours'
  ) > 30 then
    raise sqlstate 'PT429' using message = 'you can pick 30 times in 24 hours';
  end if;

  return null;
end;
$$;

create trigger jobs_within_rate_limit
  after insert on public.jobs
  for each row
  when (auth.uid() is not null)
  execute function public.limit_picking();

revoke execute on function
  public.lock_rate_limit(uuid, text),
  public.limit_problem_posting(),
  public.limit_applying(),
  public.limit_picking()
from public, anon, authenticated;
