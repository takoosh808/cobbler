create type public.trade as enum (
  'food',
  'shop',
  'beauty',
  'repair',
  'home-services',
  'health',
  'education',
  'events',
  'websites',
  'automation',
  'data',
  'mobile-apps',
  'integrations',
  'design',
  'other'
);

create table public.public_pages (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null unique default auth.uid() references public.profiles (id) on delete cascade,
  kind public.account_role not null default 'business',
  trade public.trade not null,
  story public.paragraph_text,
  goods public.paragraph_text,
  address public.paragraph_text,
  opening_hours public.paragraph_text,
  about public.paragraph_text,
  start_price_usd integer,
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint public_pages_fields_match_kind check (
    case kind
      when 'business' then
        trade in ('food', 'shop', 'beauty', 'repair', 'home-services', 'health', 'education', 'events', 'other')
        and num_nulls(story, goods, address, opening_hours) = 0
        and num_nonnulls(about, start_price_usd) = 0
      when 'developer' then
        trade in ('websites', 'automation', 'data', 'mobile-apps', 'integrations', 'design', 'other')
        and num_nulls(about, start_price_usd) = 0
        and num_nonnulls(story, goods, address, opening_hours) = 0
    end
  ),
  constraint public_pages_story_length check (char_length(story) between 1 and 2000),
  constraint public_pages_goods_length check (char_length(goods) between 1 and 1000),
  constraint public_pages_address_length check (char_length(address) between 1 and 200),
  constraint public_pages_opening_hours_length check (char_length(opening_hours) between 1 and 500),
  constraint public_pages_about_length check (char_length(about) between 1 and 2000),
  constraint public_pages_start_price_range check (start_price_usd between 1 and 100000)
);

alter table public.public_pages enable row level security;

revoke all on table public.public_pages from public, anon, authenticated;

grant select on table public.public_pages to authenticated;

grant insert (trade, story, goods, address, opening_hours, about, start_price_usd)
  on table public.public_pages to authenticated;

grant update (trade, story, goods, address, opening_hours, about, start_price_usd, is_public)
  on table public.public_pages to authenticated;

create policy public_pages_select_own_or_public on public.public_pages
  for select to authenticated
  using ((select public.has_account()) and (is_public or account_id = (select auth.uid())));

create policy public_pages_insert_own on public.public_pages
  for insert to authenticated
  with check (account_id = (select auth.uid()) and (select public.has_account()));

create policy public_pages_update_own on public.public_pages
  for update to authenticated
  using (account_id = (select auth.uid()) and (select public.has_account()))
  with check (account_id = (select auth.uid()));

create function public.set_public_page_kind()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select role into new.kind from public.profiles where id = new.account_id;
  return new;
end;
$$;

create trigger public_pages_set_kind
  before insert or update on public.public_pages
  for each row execute function public.set_public_page_kind();

create trigger public_pages_set_updated_at
  before update on public.public_pages
  for each row execute function public.set_updated_at();

create index problems_open_business_idx on public.problems (business_id, ordinal desc) where closed_at is null;

create function public.read_public_page(page uuid)
returns table (
  id uuid,
  display_name text,
  kind public.account_role,
  trade public.trade,
  story text,
  goods text,
  address text,
  opening_hours text,
  about text,
  start_price_usd integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    pages.id,
    profiles.display_name,
    pages.kind,
    pages.trade,
    pages.story::text,
    pages.goods::text,
    pages.address::text,
    pages.opening_hours::text,
    pages.about::text,
    pages.start_price_usd
  from public.public_pages as pages
  join public.profiles on profiles.id = pages.account_id
  where pages.id = read_public_page.page and pages.is_public;
$$;

create function public.list_public_jobs(page uuid, after_job uuid default null)
returns table (
  id uuid,
  title text,
  summary text,
  reward_usd integer,
  category public.problem_category
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    problems.id,
    problems.title::text,
    problems.summary,
    problems.reward_usd,
    problems.category
  from public.public_pages as pages
  join public.problems on problems.business_id = pages.account_id and problems.closed_at is null
  where pages.id = list_public_jobs.page
    and pages.is_public
    and (
      list_public_jobs.after_job is null
      or problems.ordinal < (
        select last_shown.ordinal
        from public.problems as last_shown
        where last_shown.id = list_public_jobs.after_job and last_shown.business_id = pages.account_id
      )
    )
  order by problems.ordinal desc
  limit 21;
$$;

create function public.read_public_job(job uuid)
returns table (
  id uuid,
  page_id uuid,
  display_name text,
  title text,
  description text,
  done_when text,
  reward_usd integer,
  category public.problem_category
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    problems.id,
    pages.id,
    profiles.display_name,
    problems.title::text,
    problems.description::text,
    problems.done_when::text,
    problems.reward_usd,
    problems.category
  from public.problems
  join public.public_pages as pages on pages.account_id = problems.business_id and pages.is_public
  join public.profiles on profiles.id = problems.business_id
  where problems.id = read_public_job.job and problems.closed_at is null;
$$;

revoke execute on function
  public.set_public_page_kind(),
  public.read_public_page(uuid),
  public.list_public_jobs(uuid, uuid),
  public.read_public_job(uuid)
from public, anon, authenticated;

grant execute on function
  public.read_public_page(uuid),
  public.list_public_jobs(uuid, uuid),
  public.read_public_job(uuid)
to anon, authenticated;

create or replace function public.snapshot_report()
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

    select
      profiles.display_name,
      concat_ws(
        E'\n',
        nullif(profiles.bio, ''),
        profiles.website_url,
        pages.story,
        pages.goods,
        pages.address,
        pages.opening_hours,
        pages.about
      )
    into new.target_name, new.target_text
    from public.profiles
    left join public.public_pages as pages on pages.account_id = profiles.id and pages.is_public
    where profiles.id = new.account_id;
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

notify pgrst, 'reload schema';
