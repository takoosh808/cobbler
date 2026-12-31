alter table public.completed_jobs
  add column business_name text,
  add column developer_name text,
  add column reward_usd integer;

update public.completed_jobs
set business_name = business.display_name, developer_name = developer.display_name, reward_usd = problems.reward_usd
from public.profiles as business, public.profiles as developer, public.problems
where business.id = completed_jobs.business_id
  and developer.id = completed_jobs.developer_id
  and problems.id = completed_jobs.problem_id;

alter table public.completed_jobs
  drop constraint completed_jobs_pkey,
  drop constraint completed_jobs_ordinal_key,
  add constraint completed_jobs_pkey primary key (ordinal),
  add constraint completed_jobs_problem_id_key unique (problem_id),
  alter column problem_id drop not null,
  alter column business_id drop not null,
  alter column developer_id drop not null,
  alter column business_name set not null,
  alter column developer_name set not null,
  alter column reward_usd set not null,
  drop constraint completed_jobs_problem_id_fkey,
  drop constraint completed_jobs_business_id_fkey,
  drop constraint completed_jobs_developer_id_fkey,
  add constraint completed_jobs_problem_id_fkey
    foreign key (problem_id) references public.problems (id) on delete set null,
  add constraint completed_jobs_business_id_fkey
    foreign key (business_id) references public.profiles (id) on delete set null,
  add constraint completed_jobs_developer_id_fkey
    foreign key (developer_id) references public.profiles (id) on delete set null;

create index completed_jobs_business_idx on public.completed_jobs (business_id);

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
  select reward_usd into new.reward_usd from public.problems where id = new.problem_id;
  return new;
end;
$$;

alter table public.cancelled_jobs add column business_name text;

update public.cancelled_jobs
set business_name = profiles.display_name
from public.profiles
where profiles.id = cancelled_jobs.business_id;

alter table public.cancelled_jobs
  alter column business_id drop not null,
  alter column business_name set not null,
  drop constraint cancelled_jobs_business_id_fkey,
  drop constraint cancelled_jobs_problem_id_fkey,
  add constraint cancelled_jobs_business_id_fkey
    foreign key (business_id) references public.profiles (id) on delete set null,
  add constraint cancelled_jobs_problem_id_fkey
    foreign key (problem_id) references public.problems (id) on delete set null;

create function public.snapshot_cancelled_business()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select display_name into new.business_name from public.profiles where id = new.business_id;
  return new;
end;
$$;

create trigger cancelled_jobs_snapshot_business
  before insert on public.cancelled_jobs
  for each row execute function public.snapshot_cancelled_business();

alter table public.reports
  add column reporter_name text,
  add column target_kind text,
  add column target_name text,
  add column target_title text,
  add column target_text text;

update public.reports
set
  reporter_name = (select display_name from public.profiles where id = reports.reporter_id),
  target_kind = case when problem_id is null then 'account' else 'problem' end,
  target_name = coalesce(
    (select display_name from public.profiles where id = reports.account_id),
    (select profiles.display_name from public.problems join public.profiles on profiles.id = problems.business_id where problems.id = reports.problem_id)
  ),
  target_title = (select title from public.problems where id = reports.problem_id),
  target_text = coalesce(
    (select concat_ws(E'\n', nullif(bio, ''), website_url) from public.profiles where id = reports.account_id),
    (select concat_ws(E'\n', description, done_when) from public.problems where id = reports.problem_id)
  );

alter table public.reports
  alter column reporter_id drop not null,
  drop constraint reports_one_target,
  add constraint reports_one_target check (num_nonnulls(problem_id, account_id) <= 1),
  drop constraint reports_reporter_id_fkey,
  drop constraint reports_problem_id_fkey,
  drop constraint reports_account_id_fkey,
  add constraint reports_reporter_id_fkey
    foreign key (reporter_id) references public.profiles (id) on delete set null,
  add constraint reports_problem_id_fkey
    foreign key (problem_id) references public.problems (id) on delete set null,
  add constraint reports_account_id_fkey
    foreign key (account_id) references public.profiles (id) on delete set null;

create function public.snapshot_report()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if num_nonnulls(new.problem_id, new.account_id) <> 1 then
    raise check_violation using message = 'a report has one target';
  end if;

  select display_name into new.reporter_name from public.profiles where id = new.reporter_id;

  if new.problem_id is null then
    new.target_kind = 'account';
    new.target_title = null;

    select display_name, concat_ws(E'\n', nullif(bio, ''), website_url)
    into new.target_name, new.target_text
    from public.profiles
    where id = new.account_id;
  else
    new.target_kind = 'problem';

    select profiles.display_name, problems.title, concat_ws(E'\n', problems.description, problems.done_when)
    into new.target_name, new.target_title, new.target_text
    from public.problems
    join public.profiles on profiles.id = problems.business_id
    where problems.id = new.problem_id;
  end if;

  return new;
end;
$$;

create trigger reports_snapshot
  before insert on public.reports
  for each row execute function public.snapshot_report();

revoke execute on function
  public.snapshot_cancelled_business(),
  public.snapshot_report()
from public, anon, authenticated;

notify pgrst, 'reload schema';
