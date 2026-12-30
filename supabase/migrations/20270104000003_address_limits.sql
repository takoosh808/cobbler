create table public.auth_requests (
  source inet not null,
  kind text not null,
  requested_at timestamptz not null default now()
);

create index auth_requests_source_idx on public.auth_requests (source, kind, requested_at);

create index auth_requests_age_idx on public.auth_requests (requested_at);

alter table public.auth_requests enable row level security;

revoke all on table public.auth_requests from public, anon, authenticated;

create function public.admit_auth_request(visitor inet, action text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  network_of_visitor inet := case when family(visitor) = 6 then network(set_masklen(visitor, 64))::inet else visitor end;
  span interval;
  most integer;
begin
  case action
    when 'sign-in' then
      span := interval '10 minutes';
      most := 20;
    when 'email' then
      span := interval '1 hour';
      most := 10;
  end case;

  perform pg_advisory_xact_lock(hashtextextended(action || ':' || network_of_visitor::text, 0));

  if (
    select count(*) from public.auth_requests
    where source = network_of_visitor and kind = action and requested_at > now() - span
  ) >= most then
    return false;
  end if;

  insert into public.auth_requests (source, kind) values (network_of_visitor, action);

  return true;
end;
$$;

revoke execute on function public.admit_auth_request(inet, text) from public, anon, authenticated;

grant execute on function public.admit_auth_request(inet, text) to service_role;

select cron.schedule(
  'prune-auth-requests',
  '*/15 * * * *',
  $$delete from public.auth_requests where requested_at < now() - interval '1 hour'$$
);

notify pgrst, 'reload schema';
