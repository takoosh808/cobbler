create table public.account_trades (
  account_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  trade public.trade not null
);

alter table public.account_trades enable row level security;

revoke all on table public.account_trades from public, anon, authenticated;

grant select on table public.account_trades to authenticated;

grant insert (trade), update (trade) on table public.account_trades to authenticated;

create policy account_trades_select_own on public.account_trades
  for select to authenticated
  using (account_id = (select auth.uid()) and (select public.has_account()));

create policy account_trades_insert_own on public.account_trades
  for insert to authenticated
  with check (account_id = (select auth.uid()) and (select public.has_account()));

create policy account_trades_update_own on public.account_trades
  for update to authenticated
  using (account_id = (select auth.uid()) and (select public.has_account()))
  with check (account_id = (select auth.uid()));

create function public.check_account_trade()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  account_kind public.account_role;
begin
  select role into account_kind from public.profiles where id = new.account_id;
  if (account_kind = 'business' and new.trade in ('websites', 'automation', 'data', 'mobile-apps', 'integrations', 'design'))
    or (account_kind = 'developer' and new.trade in ('food', 'shop', 'beauty', 'repair', 'home-services', 'health', 'education', 'events'))
  then
    raise check_violation using message = 'the trade does not match the account type';
  end if;
  return new;
end;
$$;

revoke execute on function public.check_account_trade() from public, anon, authenticated;

create trigger account_trades_check
  before insert or update on public.account_trades
  for each row execute function public.check_account_trade();

notify pgrst, 'reload schema';
