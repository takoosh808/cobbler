create type public.job_state as enum ('picked', 'submitted', 'changes-requested', 'accepted', 'completed');

create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  ordinal bigint generated always as identity unique,
  problem_id uuid not null unique references public.problems (id) on delete cascade,
  business_id uuid not null references public.profiles (id) on delete cascade,
  developer_id uuid not null references public.profiles (id) on delete cascade,
  state public.job_state not null default 'picked',
  revision integer not null default 0,
  submission_link text,
  submission_notes public.paragraph_text,
  feedback public.paragraph_text,
  business_confirmed_at timestamptz,
  developer_confirmed_at timestamptz,
  picked_at timestamptz not null default now(),
  completed_at timestamptz,
  constraint jobs_picked_applicant_fkey foreign key (problem_id, developer_id)
    references public.applications (problem_id, developer_id) on delete cascade,
  constraint jobs_submission_link_valid check (
    char_length(submission_link) <= 500
    and submission_link ~ '^https://(?:(?!xn--)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?!xn--)[a-z][a-z0-9-]{0,61}[a-z0-9](?::(?:6553[0-5]|655[0-2][0-9]|65[0-4][0-9]{2}|6[0-4][0-9]{3}|[1-5][0-9]{4}|[0-9]{1,4}))?(?:[/?#][!-~]*)?$'
  ),
  constraint jobs_submission_notes_length check (char_length(submission_notes) between 1 and 2000),
  constraint jobs_feedback_length check (char_length(feedback) between 1 and 1000),
  constraint jobs_submission_matches_state check (
    (state = 'picked') = (submission_link is null)
    and (state = 'picked') = (submission_notes is null)
    and (state = 'picked') = (revision = 0)
  ),
  constraint jobs_feedback_matches_state check ((state = 'changes-requested') = (feedback is not null)),
  constraint jobs_confirmations_match_state check (
    case state
      when 'accepted' then num_nonnulls(business_confirmed_at, developer_confirmed_at) < 2
      when 'completed' then num_nonnulls(business_confirmed_at, developer_confirmed_at) = 2
      else num_nonnulls(business_confirmed_at, developer_confirmed_at) = 0
    end
  ),
  constraint jobs_completion_matches_state check ((state = 'completed') = (completed_at is not null))
);

create index jobs_business_idx on public.jobs (business_id, ordinal desc);

create index jobs_developer_idx on public.jobs (developer_id, ordinal desc);

alter table public.jobs
  alter column problem_id set statistics 0,
  alter column business_id set statistics 0,
  alter column developer_id set statistics 0,
  alter column state set statistics 0,
  alter column revision set statistics 0,
  alter column submission_link set statistics 0,
  alter column submission_notes set statistics 0,
  alter column feedback set statistics 0,
  alter column business_confirmed_at set statistics 0,
  alter column developer_confirmed_at set statistics 0,
  alter column picked_at set statistics 0,
  alter column completed_at set statistics 0;

create table public.completed_jobs (
  problem_id uuid primary key references public.problems (id) on delete cascade,
  ordinal bigint generated always as identity unique,
  business_id uuid not null references public.profiles (id) on delete cascade,
  developer_id uuid not null references public.profiles (id) on delete cascade,
  completed_at timestamptz not null default now()
);

create index completed_jobs_developer_idx on public.completed_jobs (developer_id, ordinal desc);

alter table public.jobs enable row level security;

alter table public.completed_jobs enable row level security;

revoke all on table public.jobs from public, anon, authenticated;

revoke all on table public.completed_jobs from public, anon, authenticated;

grant select on table public.jobs to authenticated;

grant select on table public.completed_jobs to authenticated;

create policy jobs_select_participants on public.jobs
  for select to authenticated
  using (
    (select public.has_account())
    and (business_id = (select auth.uid()) or developer_id = (select auth.uid()))
  );

create policy completed_jobs_select_signed_in on public.completed_jobs
  for select to authenticated
  using ((select public.has_account()));

alter table public.problems add column taken boolean not null default false;

alter table public.problems add constraint problems_taken_is_closed check (not taken or closed_at is not null);

create function public.lock_problem_terms()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.applications where problem_id = old.id) then
    raise sqlstate 'PT423' using message = 'the reward and "done when" are locked once a developer has applied';
  end if;

  return new;
end;
$$;

create trigger problems_lock_terms
  before update of reward_usd, done_when on public.problems
  for each row
  when (new.reward_usd is distinct from old.reward_usd or new.done_when is distinct from old.done_when)
  execute function public.lock_problem_terms();

create function public.require_account()
returns void
language plpgsql
set search_path = ''
as $$
begin
  if not public.has_account() then
    raise insufficient_privilege using message = 'a signed-in account is required';
  end if;
end;
$$;

create function public.refuse_job_change(target_job uuid, actor public.account_role default null)
returns void
language plpgsql
set search_path = ''
as $$
declare
  side public.account_role;
begin
  select case when business_id = auth.uid() then 'business' else 'developer' end::public.account_role
  into side
  from public.jobs
  where id = target_job and auth.uid() in (business_id, developer_id);

  if not found then
    raise sqlstate 'PT404' using message = 'there is no such job';
  end if;

  if side <> actor then
    raise insufficient_privilege using message = 'the other party takes this step';
  end if;

  raise sqlstate 'PT409' using message = 'the job has moved on';
end;
$$;

create function public.pick_developer(target_problem uuid, target_developer uuid)
returns public.jobs
language plpgsql
security definer
set search_path = ''
as $$
declare
  closed timestamptz;
  job public.jobs;
begin
  perform public.require_account();

  select closed_at into closed
  from public.problems
  where id = target_problem and business_id = auth.uid()
  for no key update;

  if not found then
    raise sqlstate 'PT404' using message = 'there is no such problem';
  end if;

  if closed is not null then
    raise sqlstate 'PT409' using message = 'the problem is closed';
  end if;

  insert into public.jobs (problem_id, business_id, developer_id)
  values (target_problem, auth.uid(), target_developer)
  returning * into job;

  update public.problems set closed_at = now(), taken = true where id = target_problem;

  return job;
end;
$$;

create function public.submit_work(target_job uuid, link text, notes text)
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
  set state = 'submitted', revision = revision + 1, submission_link = link, submission_notes = notes, feedback = null
  where id = target_job and developer_id = auth.uid() and state in ('picked', 'changes-requested')
  returning * into job;

  if not found then
    perform public.refuse_job_change(target_job, 'developer');
  end if;

  return job;
end;
$$;

create function public.request_changes(target_job uuid, seen_revision integer, note text)
returns public.jobs
language plpgsql
security definer
set search_path = ''
as $$
declare
  job public.jobs;
begin
  perform public.require_account();

  if note is null then
    raise not_null_violation using message = 'a note is required';
  end if;

  update public.jobs
  set state = 'changes-requested', feedback = note
  where id = target_job and business_id = auth.uid() and state = 'submitted' and revision = seen_revision
  returning * into job;

  if not found then
    perform public.refuse_job_change(target_job, 'business');
  end if;

  return job;
end;
$$;

create function public.accept_work(target_job uuid, seen_revision integer)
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
  set state = 'accepted'
  where id = target_job and business_id = auth.uid() and state = 'submitted' and revision = seen_revision
  returning * into job;

  if not found then
    perform public.refuse_job_change(target_job, 'business');
  end if;

  return job;
end;
$$;

create function public.confirm_payment(target_job uuid)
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
    business_confirmed_at = case when business_id = auth.uid() then now() else business_confirmed_at end,
    developer_confirmed_at = case when developer_id = auth.uid() then now() else developer_confirmed_at end,
    state = case
      when num_nonnulls(business_confirmed_at, developer_confirmed_at) = 1 then 'completed'::public.job_state
      else 'accepted'::public.job_state
    end,
    completed_at = case when num_nonnulls(business_confirmed_at, developer_confirmed_at) = 1 then now() end
  where id = target_job
    and state = 'accepted'
    and (
      (business_id = auth.uid() and business_confirmed_at is null)
      or (developer_id = auth.uid() and developer_confirmed_at is null)
    )
  returning * into job;

  if not found then
    perform public.refuse_job_change(target_job);
  end if;

  if job.state = 'completed' then
    insert into public.completed_jobs (problem_id, business_id, developer_id, completed_at)
    values (job.problem_id, job.business_id, job.developer_id, job.completed_at);
  end if;

  return job;
end;
$$;

revoke execute on function
  public.lock_problem_terms(),
  public.require_account(),
  public.refuse_job_change(uuid, public.account_role),
  public.pick_developer(uuid, uuid),
  public.submit_work(uuid, text, text),
  public.request_changes(uuid, integer, text),
  public.accept_work(uuid, integer),
  public.confirm_payment(uuid)
from public, anon, authenticated;

grant execute on function
  public.pick_developer(uuid, uuid),
  public.submit_work(uuid, text, text),
  public.request_changes(uuid, integer, text),
  public.accept_work(uuid, integer),
  public.confirm_payment(uuid)
to authenticated;

notify pgrst, 'reload schema';
