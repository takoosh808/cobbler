create extension if not exists pg_cron with schema pg_catalog;

create function public.response_window()
returns interval
language sql
immutable
set search_path = ''
as $$
  select interval '14 days';
$$;

alter table public.jobs
  add column deadline_at timestamptz,
  add column cancelled_at timestamptz;

alter table public.jobs
  alter column deadline_at set statistics 0,
  alter column cancelled_at set statistics 0;

update public.jobs
set deadline_at = now() + public.response_window()
where state in ('submitted', 'changes-requested', 'accepted');

alter table public.jobs
  drop constraint jobs_problem_id_key,
  drop constraint jobs_submission_matches_state,
  drop constraint jobs_feedback_matches_state,
  drop constraint jobs_confirmations_match_state,
  add constraint jobs_submission_matches_state check (
    (submission_link is null) = (revision = 0)
    and (submission_notes is null) = (revision = 0)
    and (state = 'cancelled' or (state = 'picked') = (revision = 0))
  ),
  add constraint jobs_feedback_matches_state check (
    case state
      when 'changes-requested' then feedback is not null
      when 'cancelled' then (feedback is null) = (revision = 0)
      else feedback is null
    end
  ),
  add constraint jobs_confirmations_match_state check (
    case state
      when 'accepted' then num_nonnulls(business_confirmed_at, developer_confirmed_at) < 2
      when 'completed' then true
      else num_nonnulls(business_confirmed_at, developer_confirmed_at) = 0
    end
  ),
  add constraint jobs_deadline_matches_state check (
    (state in ('submitted', 'changes-requested', 'accepted')) = (deadline_at is not null)
  ),
  add constraint jobs_cancellation_matches_state check ((state = 'cancelled') = (cancelled_at is not null));

create unique index jobs_live_problem_idx on public.jobs (problem_id) where state <> 'cancelled';

create index jobs_problem_idx on public.jobs (problem_id, developer_id);

create index jobs_deadline_idx on public.jobs (deadline_at) where state in ('submitted', 'accepted');

alter table public.completed_jobs add column payment_confirmed boolean not null default true;

alter table public.completed_jobs alter column payment_confirmed drop default;

create function public.is_overdue(job public.jobs)
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(job.deadline_at <= now(), false);
$$;

create function public.settle_jobs()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.jobs
  set state = 'accepted', deadline_at = deadline_at + public.response_window()
  where state = 'submitted' and deadline_at <= now();

  with settled as (
    update public.jobs
    set state = 'completed', completed_at = deadline_at, deadline_at = null
    where state = 'accepted' and deadline_at <= now()
    returning problem_id, business_id, developer_id, completed_at
  )
  insert into public.completed_jobs (problem_id, business_id, developer_id, completed_at, payment_confirmed)
  select problem_id, business_id, developer_id, completed_at, false
  from settled;
end;
$$;

create function public.cancel_job(target_job uuid)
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
  set state = 'cancelled', cancelled_at = now(), deadline_at = null
  where id = target_job
    and business_id = auth.uid()
    and (state = 'picked' or (state = 'changes-requested' and deadline_at <= now()))
  returning * into job;

  if not found then
    perform public.refuse_job_change(target_job, 'business');
  end if;

  update public.problems set closed_at = null, taken = false where id = job.problem_id;

  return job;
end;
$$;

create or replace function public.submit_work(target_job uuid, seen_revision integer, link text, notes text)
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
    state = 'submitted',
    revision = revision + 1,
    submission_link = link,
    submission_notes = notes,
    feedback = null,
    deadline_at = now() + public.response_window()
  where id = target_job
    and developer_id = auth.uid()
    and state in ('picked', 'changes-requested')
    and revision = seen_revision
  returning * into job;

  if not found then
    perform public.refuse_job_change(target_job, 'developer');
  end if;

  return job;
end;
$$;

create or replace function public.request_changes(target_job uuid, seen_revision integer, note text)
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
  set state = 'changes-requested', feedback = note, deadline_at = now() + public.response_window()
  where id = target_job
    and business_id = auth.uid()
    and state = 'submitted'
    and revision = seen_revision
    and deadline_at > now()
  returning * into job;

  if not found then
    perform public.refuse_job_change(target_job, 'business');
  end if;

  return job;
end;
$$;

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
  set state = 'accepted', deadline_at = now() + public.response_window()
  where id = target_job
    and business_id = auth.uid()
    and state = 'submitted'
    and revision = seen_revision
    and deadline_at > now()
  returning * into job;

  if not found then
    perform public.refuse_job_change(target_job, 'business');
  end if;

  return job;
end;
$$;

create or replace function public.confirm_payment(target_job uuid)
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
    completed_at = case when num_nonnulls(business_confirmed_at, developer_confirmed_at) = 1 then now() end,
    deadline_at = case when num_nonnulls(business_confirmed_at, developer_confirmed_at) = 0 then deadline_at end
  where id = target_job
    and state = 'accepted'
    and deadline_at > now()
    and (
      (business_id = auth.uid() and business_confirmed_at is null)
      or (developer_id = auth.uid() and developer_confirmed_at is null)
    )
  returning * into job;

  if not found then
    perform public.refuse_job_change(target_job);
  end if;

  if job.state = 'completed' then
    insert into public.completed_jobs (problem_id, business_id, developer_id, completed_at, payment_confirmed)
    values (job.problem_id, job.business_id, job.developer_id, job.completed_at, true);
  end if;

  return job;
end;
$$;

revoke execute on function
  public.response_window(),
  public.is_overdue(public.jobs),
  public.settle_jobs(),
  public.cancel_job(uuid)
from public, anon, authenticated;

grant execute on function
  public.is_overdue(public.jobs),
  public.cancel_job(uuid)
to authenticated;

select cron.schedule('settle-jobs', '* * * * *', 'select public.settle_jobs()');

select cron.schedule(
  'prune-cron-history',
  '23 4 * * *',
  $$delete from cron.job_run_details where end_time < now() - interval '7 days'$$
);

notify pgrst, 'reload schema';
