create schema site_owner;

revoke all on schema site_owner from public;

create view site_owner.pilot_counts as
select
  (select count(*) from public.completed_jobs)
    + (
      select count(distinct picked.problem_id)
      from public.jobs as picked
      where not exists (
        select 1
        from public.jobs as finished
        where finished.problem_id = picked.problem_id and finished.state = 'completed'
      )
    ) as jobs_with_developer,
  (select count(*) from public.completed_jobs) as completed_jobs,
  (select count(*) from public.public_pages where kind = 'business' and is_public) as vendor_pages,
  (select count(*) from public.public_pages where kind = 'developer' and is_public) as developer_pages;

revoke all on table site_owner.pilot_counts from public;
