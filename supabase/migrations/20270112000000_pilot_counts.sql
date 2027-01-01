create schema site_owner;

revoke all on schema site_owner from public;

create table site_owner.picked_jobs (
  problem_id uuid primary key
);

create function site_owner.record_picked_job()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into site_owner.picked_jobs (problem_id)
  values (new.problem_id)
  on conflict do nothing;

  return null;
end;
$$;

revoke execute on function site_owner.record_picked_job() from public;

create trigger jobs_record_picked_job
  after insert on public.jobs
  for each row execute function site_owner.record_picked_job();

insert into site_owner.picked_jobs (problem_id)
select problem_id from public.jobs
union
select problem_id from public.completed_jobs where problem_id is not null;

insert into site_owner.picked_jobs (problem_id)
select gen_random_uuid()
from generate_series(
  1,
  (select count(*) from public.completed_jobs where problem_id is null)
    - (
      select count(*)
      from public.jobs
      join public.problems on problems.id = jobs.problem_id
      where jobs.state = 'completed' and problems.is_direct
    )
);

create view site_owner.pilot_counts as
select
  (select count(*) from site_owner.picked_jobs) as jobs_with_developer,
  (select count(*) from public.completed_jobs) as completed_jobs,
  (select count(*) from public.public_pages where kind = 'business' and is_public) as vendor_pages,
  (select count(*) from public.public_pages where kind = 'developer' and is_public) as developer_pages;

revoke all on all tables in schema site_owner from public;
