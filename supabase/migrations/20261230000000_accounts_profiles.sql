create type public.account_role as enum ('business', 'developer');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.account_role not null,
  display_name text not null,
  bio text not null default '',
  website_url text,
  adult_confirmed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_display_name_valid check (
    char_length(display_name) between 1 and 80
    and display_name !~ '^\s|\s$|[[:cntrl:]]'
  ),
  constraint profiles_bio_valid check (char_length(bio) <= 1000),
  constraint profiles_website_url_valid check (
    website_url is null
    or (char_length(website_url) <= 200 and website_url ~ '^https://[^\s[:cntrl:]]+$')
  )
);

alter table public.profiles enable row level security;

revoke all on table public.profiles from public, anon, authenticated;

grant select (id, role, display_name, bio, website_url, created_at, updated_at)
  on table public.profiles to authenticated;

grant update (display_name, bio, website_url) on table public.profiles to authenticated;

create policy profiles_select_signed_in on public.profiles
  for select to authenticated
  using (true);

create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (new.raw_user_meta_data -> 'confirmed_adult') is distinct from 'true'::jsonb then
    raise exception 'signup requires confirming age 18 or older' using errcode = 'check_violation';
  end if;

  insert into public.profiles (id, role, display_name)
  values (
    new.id,
    (new.raw_user_meta_data ->> 'role')::public.account_role,
    new.raw_user_meta_data ->> 'display_name'
  );

  return new;
end;
$$;

revoke execute on function public.create_profile_for_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.create_profile_for_new_user();

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

revoke execute on function public.set_updated_at() from public, anon, authenticated;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();
