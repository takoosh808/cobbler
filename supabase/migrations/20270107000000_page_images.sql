create extension if not exists pg_net;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('page-images', 'page-images', false, 900000, array['image/jpeg', 'image/png']);

create policy page_images_closed_to_accounts on storage.objects
  as restrictive
  for all to anon, authenticated
  using (bucket_id <> 'page-images')
  with check (bucket_id <> 'page-images');

create type public.image_kind as enum ('logo', 'photo');

create table public.page_images (
  id uuid primary key default gen_random_uuid(),
  page_id uuid not null references public.public_pages (id) on delete cascade,
  kind public.image_kind not null,
  slot smallint not null,
  content_type text not null,
  width integer not null,
  height integer not null,
  path text not null generated always as (
    id::text || case content_type when 'image/png' then '.png' else '.jpg' end
  ) stored,
  created_at timestamptz not null default now(),
  constraint page_images_one_per_slot unique (page_id, kind, slot),
  constraint page_images_slot_range check (slot between 1 and case kind when 'logo' then 1 else 6 end),
  constraint page_images_type check (content_type in ('image/jpeg', 'image/png')),
  constraint page_images_size check (width between 1 and 2000 and height between 1 and 2000)
);

alter table public.page_images enable row level security;

revoke all on table public.page_images from public, anon, authenticated;

grant select, delete on table public.page_images to authenticated;

grant select, insert, delete on table public.page_images to service_role;

create policy page_images_select_visible on public.page_images
  for select to authenticated
  using (exists (select 1 from public.public_pages as pages where pages.id = page_images.page_id));

create policy page_images_delete_own on public.page_images
  for delete to authenticated
  using (
    exists (
      select 1 from public.public_pages as pages
      where pages.id = page_images.page_id and pages.account_id = (select auth.uid())
    )
    and (select public.has_account())
  );

create table public.image_uploads (
  account_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.image_uploads enable row level security;

revoke all on table public.image_uploads from public, anon, authenticated;

create index image_uploads_recent_idx on public.image_uploads (account_id, created_at);

create function public.limit_image_uploads()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner uuid;
begin
  select account_id into owner from public.public_pages where id = new.page_id;
  perform public.lock_rate_limit(owner, 'image');

  delete from public.image_uploads
  where account_id = owner and created_at <= now() - interval '24 hours';

  insert into public.image_uploads (account_id) values (owner);

  if (select count(*) from public.image_uploads where account_id = owner) > 40 then
    raise sqlstate 'PT429' using message = 'you can add 40 images in 24 hours';
  end if;

  return null;
end;
$$;

revoke execute on function public.limit_image_uploads() from public, anon, authenticated;

create trigger page_images_within_rate_limit
  after insert on public.page_images
  for each row execute function public.limit_image_uploads();

create table public.image_removals (
  path text primary key,
  queued_at timestamptz not null default now()
);

alter table public.image_removals enable row level security;

revoke all on table public.image_removals from public, anon, authenticated;

grant select on table public.image_removals to service_role;

create function public.queue_image_removal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.image_removals (path) values (old.path) on conflict do nothing;
  return old;
end;
$$;

create trigger page_images_queue_removal
  after delete on public.page_images
  for each row execute function public.queue_image_removal();

create function public.purge_removed_images()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  storage_url text;
  storage_key text;
  removal record;
begin
  delete from public.image_removals as removals
  where removals.queued_at < now() - interval '5 minutes'
    and not exists (
      select 1 from storage.objects
      where objects.bucket_id = 'page-images' and objects.name = removals.path
    );

  select decrypted_secret into storage_url from vault.decrypted_secrets where name = 'storage_url';
  select decrypted_secret into storage_key from vault.decrypted_secrets where name = 'storage_key';

  if storage_url is null or storage_key is null then
    return;
  end if;

  for removal in select path from public.image_removals order by queued_at limit 100 loop
    perform net.http_delete(
      url => storage_url || '/storage/v1/object/page-images/' || removal.path,
      headers => jsonb_build_object('apikey', storage_key, 'Authorization', 'Bearer ' || storage_key)
    );
  end loop;
end;
$$;

select cron.schedule('purge-removed-images', '* * * * *', 'select public.purge_removed_images();');

create function public.list_page_images(page uuid)
returns table (
  id uuid,
  kind public.image_kind,
  width integer,
  height integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select images.id, images.kind, images.width, images.height
  from public.public_pages as pages
  join public.page_images as images on images.page_id = pages.id
  where pages.id = list_page_images.page
    and (pages.is_public or (pages.account_id = (select auth.uid()) and (select public.has_account())))
  order by images.kind, images.slot;
$$;

create function public.read_page_image(image uuid)
returns table (
  path text,
  content_type text
)
language sql
stable
security definer
set search_path = ''
as $$
  select images.path, images.content_type
  from public.page_images as images
  join public.public_pages as pages on pages.id = images.page_id
  where images.id = read_page_image.image
    and (pages.is_public or (pages.account_id = (select auth.uid()) and (select public.has_account())));
$$;

revoke execute on function
  public.queue_image_removal(),
  public.purge_removed_images(),
  public.list_page_images(uuid),
  public.read_page_image(uuid)
from public, anon, authenticated;

grant execute on function
  public.list_page_images(uuid),
  public.read_page_image(uuid)
to anon, authenticated;

alter table public.reports
  add column image_id uuid references public.page_images (id) on delete set null,
  drop constraint reports_one_target,
  add constraint reports_one_target check (num_nonnulls(problem_id, account_id, image_id) <= 1);

create unique index reports_open_image_idx on public.reports (reporter_id, image_id) where resolved_at is null;

create index reports_image_idx on public.reports (image_id);

grant insert (image_id) on table public.reports to authenticated;

drop policy reports_insert_own on public.reports;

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
    and (
      image_id is null
      or exists (
        select 1 from public.page_images as images
        join public.public_pages as pages on pages.id = images.page_id
        where images.id = reports.image_id and pages.is_public and pages.account_id <> (select auth.uid())
      )
    )
  );

create or replace function public.snapshot_report()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if num_nonnulls(new.problem_id, new.account_id, new.image_id) <> 1 then
    raise check_violation using message = 'a report has one target';
  end if;

  select display_name into new.reporter_name from public.profiles where id = new.reporter_id;

  if new.image_id is not null then
    new.target_kind = 'image';
    new.target_title = null;

    select profiles.display_name, images.path
    into new.target_name, new.target_text
    from public.page_images as images
    join public.public_pages as pages on pages.id = images.page_id
    join public.profiles on profiles.id = pages.account_id
    where images.id = new.image_id;
  elsif new.problem_id is null then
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
