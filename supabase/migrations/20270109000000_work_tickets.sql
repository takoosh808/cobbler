create type public.ticket_type as enum ('bug', 'new-feature', 'change', 'task');

create type public.ticket_priority as enum ('low', 'normal', 'high');

alter table public.problems
  add column ticket_number integer,
  add column type public.ticket_type,
  add column priority public.ticket_priority,
  add column expected_result public.paragraph_text,
  add column steps_to_reproduce public.paragraph_text,
  add column technology public.single_line_text,
  add column link_url text,
  add column type_filter text generated always as (
    case type
      when 'bug' then 'bug'
      when 'new-feature' then 'new-feature'
      when 'change' then 'change'
      when 'task' then 'task'
    end
  ) stored,
  alter column reward_usd drop not null,
  add constraint problems_ticket_complete check (num_nulls(type, priority, expected_result) in (0, 3)),
  add constraint problems_steps_match_type check (
    (steps_to_reproduce is not null) = (type is not distinct from 'bug'::public.ticket_type)
  ),
  add constraint problems_ticket_extras check (type is not null or num_nonnulls(technology, link_url) = 0),
  add constraint problems_expected_result_length check (char_length(expected_result) between 1 and 2000),
  add constraint problems_steps_length check (char_length(steps_to_reproduce) between 1 and 2000),
  add constraint problems_technology_length check (char_length(technology) between 1 and 200),
  add constraint problems_link_valid check (
    char_length(link_url) <= 500
    and link_url ~ '^https://(?:(?!xn--)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?!xn--)[a-z][a-z0-9-]{0,61}[a-z0-9](?::(?:6553[0-5]|655[0-2][0-9]|65[0-4][0-9]{2}|6[0-4][0-9]{3}|[1-5][0-9]{4}|[0-9]{1,4}))?(?:[/?#][!-~]*)?$'
  );

create function public.new_ticket_number()
returns integer
language plpgsql
volatile
set search_path = ''
as $$
declare
  candidate integer;
begin
  loop
    candidate = 100000 + floor(random() * 900000)::integer;
    exit when not exists (select 1 from public.problems where ticket_number = candidate);
  end loop;
  return candidate;
end;
$$;

do $$
declare
  posted uuid;
begin
  for posted in select id from public.problems loop
    update public.problems set ticket_number = public.new_ticket_number() where id = posted;
  end loop;
end;
$$;

alter table public.problems
  alter column ticket_number set not null,
  alter column ticket_number set default 0,
  add constraint problems_ticket_number_key unique (ticket_number),
  add constraint problems_ticket_number_range check (ticket_number between 100000 and 999999);

create function public.open_ticket()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.type is null and auth.uid() is not null then
    raise check_violation using message = 'a job needs a type, a priority and an expected result';
  end if;

  new.ticket_number = public.new_ticket_number();

  return new;
end;
$$;

create trigger problems_open_ticket
  before insert on public.problems
  for each row execute function public.open_ticket();

create function public.keep_ticket_form()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise check_violation using message = 'a job cannot gain or lose its ticket fields';
end;
$$;

create trigger problems_keep_ticket_form
  before update of type on public.problems
  for each row
  when ((new.type is null) <> (old.type is null))
  execute function public.keep_ticket_form();

grant insert (type, priority, expected_result, steps_to_reproduce, technology, link_url)
  on table public.problems to authenticated;

grant update (type, priority, expected_result, steps_to_reproduce, technology, link_url)
  on table public.problems to authenticated;

create index problems_open_type_idx on public.problems (type_filter, ordinal desc) where closed_at is null;

create index problems_open_category_type_idx
  on public.problems (category_filter, type_filter, ordinal desc) where closed_at is null;

create or replace function public.lock_problem_terms()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.applications where problem_id = old.id) then
    raise sqlstate 'PT423' using message = 'the reward, "done when" and expected result are locked once a developer has applied';
  end if;

  new.terms_version = old.terms_version + 1;

  return new;
end;
$$;

drop trigger problems_lock_terms on public.problems;

create trigger problems_lock_terms
  before update of reward_usd, done_when, expected_result on public.problems
  for each row
  when (
    new.reward_usd is distinct from old.reward_usd
    or new.done_when is distinct from old.done_when
    or new.expected_result is distinct from old.expected_result
  )
  execute function public.lock_problem_terms();

create table public.professors (
  account_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  details public.paragraph_text not null,
  requested_at timestamptz not null default now(),
  approved_at timestamptz,
  constraint professors_details_length check (char_length(details) between 1 and 500)
);

alter table public.professors enable row level security;

revoke all on table public.professors from public, anon, authenticated;

grant select on table public.professors to authenticated;

grant insert (details) on table public.professors to authenticated;

create policy professors_select_own on public.professors
  for select to authenticated
  using ((select public.has_account()) and account_id = (select auth.uid()));

create policy professors_insert_own_business on public.professors
  for insert to authenticated
  with check (
    account_id = (select auth.uid())
    and (select public.has_account())
    and exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'business')
  );

create function public.is_approved_professor(account uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform 1 from public.professors where account_id = account and approved_at is not null for share;
  return found;
end;
$$;

create function public.require_professor()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_approved_professor(new.business_id) then
    raise insufficient_privilege using message = 'only an approved professor can post a job with no pay';
  end if;

  return new;
end;
$$;

create trigger problems_unpaid_needs_professor
  before insert on public.problems
  for each row
  when (new.reward_usd is null)
  execute function public.require_professor();

create trigger problems_unpaying_needs_professor
  before update of reward_usd on public.problems
  for each row
  when (new.reward_usd is null and old.reward_usd is not null)
  execute function public.require_professor();

create function public.close_unpaid_jobs()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.problems
  set closed_at = now()
  where business_id = old.account_id and reward_usd is null and closed_at is null;

  return null;
end;
$$;

create trigger professors_removed
  after delete on public.professors
  for each row
  when (old.approved_at is not null)
  execute function public.close_unpaid_jobs();

create trigger professors_unapproved
  after update of approved_at on public.professors
  for each row
  when (old.approved_at is not null and new.approved_at is null)
  execute function public.close_unpaid_jobs();

create function public.is_unpaid(problem uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (select 1 from public.problems where id = problem and reward_usd is null);
$$;

alter table public.completed_jobs
  alter column reward_usd drop not null,
  add constraint completed_jobs_unpaid_has_no_payment check (reward_usd is not null or not payment_confirmed);

create or replace function public.accept_work(target_job uuid, seen_revision integer)
returns public.jobs
language plpgsql
security definer
set search_path = ''
as $$
declare
  job public.jobs;
begin
  perform public.require_account();

  update public.jobs
  set
    state = case when public.is_unpaid(problem_id) then 'completed'::public.job_state else 'accepted'::public.job_state end,
    completed_at = case when public.is_unpaid(problem_id) then now() end,
    deadline_at = case when not public.is_unpaid(problem_id) then now() + public.response_window() end
  where id = target_job
    and business_id = auth.uid()
    and state = 'submitted'
    and revision = seen_revision
    and deadline_at > now()
  returning * into job;

  if not found then
    perform public.refuse_job_change(target_job, 'business');
  end if;

  if job.state = 'completed' then
    insert into public.completed_jobs (problem_id, business_id, developer_id, completed_at, payment_confirmed)
    values (job.problem_id, job.business_id, job.developer_id, job.completed_at, false);
  end if;

  return job;
end;
$$;

create or replace function public.settle_jobs()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  with settled as (
    update public.jobs
    set state = 'completed', completed_at = deadline_at, deadline_at = null
    where deadline_at <= now()
      and (state = 'accepted' or (state = 'submitted' and public.is_unpaid(problem_id)))
    returning problem_id, business_id, developer_id, completed_at
  )
  insert into public.completed_jobs (problem_id, business_id, developer_id, completed_at, payment_confirmed)
  select problem_id, business_id, developer_id, completed_at, false
  from settled;

  update public.jobs
  set state = 'accepted', deadline_at = now() + public.response_window()
  where state = 'submitted' and deadline_at <= now();
end;
$$;

create or replace function public.cancel_job(target_job uuid)
returns public.jobs
language plpgsql
security definer
set search_path = ''
as $$
declare
  job public.jobs;
  reopens boolean;
begin
  perform public.require_account();

  update public.jobs
  set state = 'cancelled', cancelled_at = now(), deadline_at = null
  where id = target_job
    and business_id = auth.uid()
    and (state = 'picked' or (state = 'changes-requested' and deadline_at <= now()))
  returning * into job;

  if not found then
    perform public.refuse_job_change(target_job, 'business');
  end if;

  reopens = not public.is_unpaid(job.problem_id) or public.is_approved_professor(job.business_id);

  update public.problems
  set closed_at = case when reopens then null else closed_at end, taken = false
  where id = job.problem_id;

  return job;
end;
$$;

create or replace function public.snapshot_report()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if num_nonnulls(new.problem_id, new.account_id, new.image_id) <> 1 then
    raise check_violation using message = 'a report has one target';
  end if;

  select display_name into new.reporter_name from public.profiles where id = new.reporter_id;

  if new.image_id is not null then
    new.target_kind = 'image';
    new.target_title = null;

    select profiles.display_name, images.path
    into new.target_name, new.target_text
    from public.page_images as images
    join public.public_pages as pages on pages.id = images.page_id
    join public.profiles on profiles.id = pages.account_id
    where images.id = new.image_id;
  elsif new.problem_id is null then
    new.target_kind = 'account';
    new.target_title = null;

    select
      profiles.display_name,
      concat_ws(
        E'\n',
        nullif(profiles.bio, ''),
        profiles.website_url,
        pages.story,
        pages.goods,
        pages.address,
        pages.opening_hours,
        pages.about
      )
    into new.target_name, new.target_text
    from public.profiles
    left join public.public_pages as pages on pages.account_id = profiles.id and pages.is_public
    where profiles.id = new.account_id;
  else
    new.target_kind = 'problem';

    select
      profiles.display_name,
      problems.title,
      concat_ws(
        E'\n',
        problems.description,
        problems.expected_result,
        problems.steps_to_reproduce,
        problems.technology,
        problems.link_url,
        problems.done_when
      )
    into new.target_name, new.target_title, new.target_text
    from public.problems
    join public.profiles on profiles.id = problems.business_id
    where problems.id = new.problem_id;
  end if;

  return new;
end;
$$;

drop function public.list_public_jobs(uuid, uuid);

create function public.list_public_jobs(page uuid, after_job uuid default null)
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
  join public.problems on problems.business_id = pages.account_id and problems.closed_at is null
  where pages.id = list_public_jobs.page
    and pages.is_public
    and (
      list_public_jobs.after_job is null
      or problems.ordinal < (
        select last_shown.ordinal
        from public.problems as last_shown
        where last_shown.id = list_public_jobs.after_job and last_shown.business_id = pages.account_id
      )
    )
  order by problems.ordinal desc
  limit 21;
$$;

drop function public.read_public_job(uuid);

create function public.read_public_job(job uuid)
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
  where problems.id = read_public_job.job and problems.closed_at is null;
$$;

revoke execute on function
  public.new_ticket_number(),
  public.open_ticket(),
  public.keep_ticket_form(),
  public.is_approved_professor(uuid),
  public.require_professor(),
  public.close_unpaid_jobs(),
  public.is_unpaid(uuid),
  public.list_public_jobs(uuid, uuid),
  public.read_public_job(uuid)
from public, anon, authenticated;

grant execute on function
  public.list_public_jobs(uuid, uuid),
  public.read_public_job(uuid)
to anon, authenticated;

notify pgrst, 'reload schema';
