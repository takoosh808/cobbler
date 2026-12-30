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
    where state = 'accepted' and deadline_at <= now()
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
