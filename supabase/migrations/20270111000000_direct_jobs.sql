alter table public.problems
  add column sent_to uuid references public.profiles (id) on delete cascade,
  add column is_direct boolean generated always as (sent_to is not null) stored,
  add column refused_at timestamptz,
  add constraint problems_direct_is_ticket check (sent_to is null or type is not null),
  add constraint problems_refusal_is_final check (
    refused_at is null or (sent_to is not null and closed_at is not null and not taken)
  );

alter table public.problems
  alter column sent_to set statistics 0,
  alter column refused_at set statistics 0;

grant insert (sent_to) on table public.problems to authenticated;

create index problems_sent_to_idx on public.problems (sent_to, ordinal desc) where sent_to is not null;

create index problems_waiting_idx on public.problems (sent_to, ordinal desc)
  where sent_to is not null and closed_at is null;

create index problems_direct_recent_idx on public.problems (business_id, created_at) where sent_to is not null;

drop index public.problems_open_idx;

drop index public.problems_open_category_idx;

drop index public.problems_open_type_idx;

drop index public.problems_open_category_type_idx;

create index problems_open_idx on public.problems (ordinal desc) where closed_at is null and not is_direct;

create index problems_open_category_idx on public.problems (category_filter, ordinal desc)
  where closed_at is null and not is_direct;

create index problems_open_type_idx on public.problems (type_filter, ordinal desc)
  where closed_at is null and not is_direct;

create index problems_open_category_type_idx on public.problems (category_filter, type_filter, ordinal desc)
  where closed_at is null and not is_direct;

alter policy problems_select_signed_in on public.problems
  using (
    (select public.has_account())
    and (not is_direct or business_id = (select auth.uid()) or sent_to = (select auth.uid()))
  );

create function public.require_listed_developer()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform 1 from public.public_pages
  where account_id = new.sent_to and kind = 'developer' and is_public
  for share;

  if not found then
    raise sqlstate 'PT404' using message = 'there is no such developer page';
  end if;

  return new;
end;
$$;

create trigger problems_sent_to_listed_developer
  before insert on public.problems
  for each row
  when (new.sent_to is not null)
  execute function public.require_listed_developer();

create function public.limit_sending()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.lock_rate_limit(new.business_id, 'send');

  if (
    select count(*) from public.problems
    where business_id = new.business_id and sent_to is not null and created_at > now() - interval '24 hours'
  ) > 10 then
    raise sqlstate 'PT429' using message = 'you can send 10 jobs in 24 hours';
  end if;

  if (
    select count(*) from public.problems
    where business_id = new.business_id and sent_to = new.sent_to and created_at > now() - interval '24 hours'
  ) > 3 then
    raise sqlstate 'PT429' using message = 'you can send one developer 3 jobs in 24 hours';
  end if;

  return null;
end;
$$;

create trigger problems_within_send_limit
  after insert on public.problems
  for each row
  when (new.sent_to is not null and auth.uid() is not null)
  execute function public.limit_sending();

create function public.keep_sent_job_unchanged()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise check_violation using message = 'a job that was sent cannot change';
end;
$$;

create trigger problems_keep_sent_job
  before update of
    title, description, done_when, reward_usd, category, type, priority, expected_result, steps_to_reproduce,
    technology, link_url, sent_to
  on public.problems
  for each row
  when (old.sent_to is not null)
  execute function public.keep_sent_job_unchanged();

create function public.keep_sent_job_closed()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.closed_at = old.closed_at;
  return new;
end;
$$;

create trigger problems_sent_job_stays_closed
  before update of closed_at on public.problems
  for each row
  when (new.closed_at is null and old.closed_at is not null and old.sent_to is not null)
  execute function public.keep_sent_job_closed();

create function public.takes_applications(problem uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (select 1 from public.problems where id = problem and sent_to is not null);
$$;

alter policy applications_insert_developer on public.applications
  with check (
    developer_id = (select auth.uid())
    and (select public.has_account())
    and exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'developer')
    and public.takes_applications(problem_id)
  );

create function public.accept_direct_job(target_problem uuid)
returns public.jobs
language plpgsql
security definer
set search_path = ''
as $$
declare
  offer public.problems;
  job public.jobs;
begin
  perform public.require_account();

  select * into offer
  from public.problems
  where id = target_problem and sent_to = auth.uid()
  for no key update;

  if not found then
    raise sqlstate 'PT404' using message = 'there is no such job';
  end if;

  if offer.closed_at is not null then
    raise sqlstate 'PT409' using message = 'the job is closed';
  end if;

  insert into public.applications (problem_id, developer_id, message, terms_version)
  values (offer.id, auth.uid(), 'I accept this job.', offer.terms_version);

  insert into public.jobs (problem_id, business_id, developer_id)
  values (offer.id, offer.business_id, auth.uid())
  returning * into job;

  update public.problems set closed_at = now(), taken = true where id = offer.id;

  return job;
end;
$$;

create function public.refuse_direct_job(target_problem uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_account();

  update public.problems
  set closed_at = now(), refused_at = now()
  where id = target_problem and sent_to = auth.uid() and closed_at is null;

  if not found then
    perform 1 from public.problems where id = target_problem and sent_to = auth.uid();

    if found then
      raise sqlstate 'PT409' using message = 'the job is closed';
    end if;

    raise sqlstate 'PT404' using message = 'there is no such job';
  end if;
end;
$$;

create or replace function public.limit_applying()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.takes_applications(new.problem_id) then
    return null;
  end if;

  perform public.lock_rate_limit(new.developer_id, 'apply');

  if (
    select count(*) from public.applications
    where developer_id = new.developer_id and created_at > now() - interval '24 hours'
      and public.takes_applications(problem_id)
  ) > 30 then
    raise sqlstate 'PT429' using message = 'you can send 30 applications in 24 hours';
  end if;

  return null;
end;
$$;

create or replace function public.limit_picking()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.takes_applications(new.problem_id) then
    return null;
  end if;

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
      and public.takes_applications(problem_id)
  ) > 30 then
    raise sqlstate 'PT429' using message = 'you can pick 30 times in 24 hours';
  end if;

  return null;
end;
$$;

alter table public.completed_jobs add column private boolean not null default false;

create or replace function public.snapshot_completed_title()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select title into new.title from public.jobs where problem_id = new.problem_id and state <> 'cancelled';
  select display_name into new.business_name from public.profiles where id = new.business_id;
  select display_name into new.developer_name from public.profiles where id = new.developer_id;
  select reward_usd, is_direct into new.reward_usd, new.private from public.problems where id = new.problem_id;
  return new;
end;
$$;

alter policy completed_jobs_select_signed_in on public.completed_jobs
  using (
    (select public.has_account())
    and (not private or business_id = (select auth.uid()) or developer_id = (select auth.uid()))
  );

alter table public.cancelled_jobs
  add column private boolean not null default false,
  add column developer_id uuid references public.profiles (id) on delete set null,
  add constraint cancelled_jobs_developer_only_if_private check (developer_id is null or private);

create index cancelled_jobs_developer_idx on public.cancelled_jobs (developer_id) where developer_id is not null;

create or replace function public.record_cancelled_work()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  direct boolean := not public.takes_applications(new.problem_id);
begin
  insert into public.cancelled_jobs (business_id, problem_id, title, cancelled_at, private, developer_id)
  values (
    new.business_id, new.problem_id, new.title, new.cancelled_at, direct,
    case when direct then new.developer_id end
  );
  return null;
end;
$$;

alter policy cancelled_jobs_select_signed_in on public.cancelled_jobs
  using (
    (select public.has_account())
    and (not private or business_id = (select auth.uid()) or developer_id = (select auth.uid()))
  );

create or replace function public.list_public_jobs(page uuid, after_job uuid default null)
returns table (
  id uuid,
  ticket_number integer,
  title text,
  summary text,
  reward_usd integer,
  category public.problem_category,
  type public.ticket_type,
  priority public.ticket_priority
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    problems.id,
    problems.ticket_number,
    problems.title::text,
    problems.summary,
    problems.reward_usd,
    problems.category,
    problems.type,
    problems.priority
  from public.public_pages as pages
  join public.problems
    on problems.business_id = pages.account_id and problems.closed_at is null and not problems.is_direct
  where pages.id = list_public_jobs.page
    and pages.is_public
    and (
      list_public_jobs.after_job is null
      or problems.ordinal < (
        select last_shown.ordinal
        from public.problems as last_shown
        where last_shown.id = list_public_jobs.after_job and last_shown.business_id = pages.account_id
          and not last_shown.is_direct
      )
    )
  order by problems.ordinal desc
  limit 21;
$$;

create or replace function public.read_public_job(job uuid)
returns table (
  id uuid,
  page_id uuid,
  display_name text,
  ticket_number integer,
  title text,
  description text,
  done_when text,
  reward_usd integer,
  category public.problem_category,
  type public.ticket_type,
  priority public.ticket_priority,
  expected_result text,
  steps_to_reproduce text,
  technology text,
  link_url text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    problems.id,
    pages.id,
    profiles.display_name,
    problems.ticket_number,
    problems.title::text,
    problems.description::text,
    problems.done_when::text,
    problems.reward_usd,
    problems.category,
    problems.type,
    problems.priority,
    problems.expected_result::text,
    problems.steps_to_reproduce::text,
    problems.technology::text,
    problems.link_url
  from public.problems
  join public.public_pages as pages on pages.account_id = problems.business_id and pages.is_public
  join public.profiles on profiles.id = problems.business_id
  where problems.id = read_public_job.job and problems.closed_at is null and not problems.is_direct;
$$;

revoke execute on function
  public.require_listed_developer(),
  public.limit_sending(),
  public.keep_sent_job_unchanged(),
  public.keep_sent_job_closed(),
  public.takes_applications(uuid),
  public.accept_direct_job(uuid),
  public.refuse_direct_job(uuid)
from public, anon, authenticated;

grant execute on function
  public.takes_applications(uuid),
  public.accept_direct_job(uuid),
  public.refuse_direct_job(uuid)
to authenticated;

notify pgrst, 'reload schema';
