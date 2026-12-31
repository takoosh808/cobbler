create type public.report_reason as enum ('spam', 'scam', 'payment', 'offensive', 'other');

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  problem_id uuid references public.problems (id) on delete cascade,
  account_id uuid references public.profiles (id) on delete cascade,
  reason public.report_reason not null,
  details public.paragraph_text not null,
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  constraint reports_one_target check (num_nonnulls(problem_id, account_id) = 1),
  constraint reports_details_length check (char_length(details) between 1 and 1000)
);

create unique index reports_open_problem_idx on public.reports (reporter_id, problem_id) where resolved_at is null;

create unique index reports_open_account_idx on public.reports (reporter_id, account_id) where resolved_at is null;

create index reports_reporter_recent_idx on public.reports (reporter_id, created_at);

create index reports_problem_idx on public.reports (problem_id);

create index reports_account_idx on public.reports (account_id);

alter table public.reports enable row level security;

revoke all on table public.reports from public, anon, authenticated;

grant insert (problem_id, account_id, reason, details) on table public.reports to authenticated;

create policy reports_insert_own on public.reports
  for insert to authenticated
  with check (
    reporter_id = (select auth.uid())
    and (select public.has_account())
    and account_id is distinct from (select auth.uid())
    and not exists (
      select 1 from public.problems
      where problems.id = reports.problem_id and problems.business_id = (select auth.uid())
    )
  );

create function public.limit_reporting()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.lock_rate_limit(new.reporter_id, 'report');

  if (
    select count(*) from public.reports
    where reporter_id = new.reporter_id and created_at > now() - interval '24 hours'
  ) > 10 then
    raise sqlstate 'PT429' using message = 'you can send 10 reports in 24 hours';
  end if;

  return null;
end;
$$;

create trigger reports_within_rate_limit
  after insert on public.reports
  for each row
  when (auth.uid() is not null)
  execute function public.limit_reporting();

revoke execute on function public.limit_reporting() from public, anon, authenticated;

notify pgrst, 'reload schema';
