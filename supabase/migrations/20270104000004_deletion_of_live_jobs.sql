create function public.settle_jobs_of_deleted_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.completed_jobs (problem_id, business_id, developer_id, completed_at, payment_confirmed)
  select problem_id, business_id, developer_id, now(), false
  from public.jobs
  where business_id = old.id and state = 'accepted'
  for update;

  update public.problems
  set closed_at = null, taken = false
  where id in (
    select problem_id from public.jobs
    where developer_id = old.id and state not in ('completed', 'cancelled')
  );

  return old;
end;
$$;

create trigger profiles_settle_jobs_before_delete
  before delete on public.profiles
  for each row execute function public.settle_jobs_of_deleted_profile();

revoke execute on function public.settle_jobs_of_deleted_profile() from public, anon, authenticated;

notify pgrst, 'reload schema';
