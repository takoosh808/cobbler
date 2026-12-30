alter table public.problems add column terms_version integer not null default 1;

alter table public.applications add column terms_version integer not null default 1;

alter table public.applications
  alter column terms_version drop default,
  alter column terms_version set statistics 0;

grant insert (terms_version) on table public.applications to authenticated;

create or replace function public.lock_problem_terms()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.applications where problem_id = old.id) then
    raise sqlstate 'PT423' using message = 'the reward and "done when" are locked once a developer has applied';
  end if;

  new.terms_version = old.terms_version + 1;

  return new;
end;
$$;

create or replace function public.refuse_application_to_closed_problem()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  closed timestamptz;
  current_terms integer;
begin
  select closed_at, terms_version into closed, current_terms
  from public.problems
  where id = new.problem_id
  for share;

  if closed is not null then
    raise sqlstate 'PT409' using message = 'the problem is closed';
  end if;

  if new.terms_version <> current_terms then
    raise sqlstate 'PT412' using message = 'the reward or "done when" changed, so read them again before applying';
  end if;

  return new;
end;
$$;

drop function public.submit_work(uuid, text, text);

create function public.submit_work(target_job uuid, seen_revision integer, link text, notes text)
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

revoke execute on function public.submit_work(uuid, integer, text, text) from public, anon, authenticated;

grant execute on function public.submit_work(uuid, integer, text, text) to authenticated;

notify pgrst, 'reload schema';
