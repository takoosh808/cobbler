alter table public.page_images
  add column description public.single_line_text,
  add constraint page_images_description_length check (char_length(description) between 1 and 150);

create function public.require_photo_description()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.kind = 'photo' and new.description is null
    and exists (select 1 from public.public_pages where id = new.page_id and kind = 'developer')
  then
    raise check_violation using message = 'a photo of a developer needs a description';
  end if;

  return new;
end;
$$;

create trigger page_images_photo_described
  before insert or update of description on public.page_images
  for each row execute function public.require_photo_description();

grant update (description) on table public.page_images to authenticated;

create policy page_images_describe_own on public.page_images
  for update to authenticated
  using (
    kind = 'photo'
    and exists (
      select 1 from public.public_pages as pages
      where pages.id = page_images.page_id and pages.account_id = (select auth.uid())
        and pages.kind = 'developer'
    )
    and (select public.has_account())
  );

drop function public.reserve_page_image(uuid, public.image_kind, text, integer, integer);

create function public.reserve_page_image(
  target_page uuid, image_type public.image_kind, mime text, pixels_wide integer, pixels_high integer,
  caption text default null
)
returns table (id uuid, path text)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  free_slot smallint;
begin
  perform pg_advisory_xact_lock(hashtextextended(target_page::text, 0));

  delete from public.page_images as images
  where images.page_id = target_page and images.kind = image_type
    and images.created_at < now() - interval '5 minutes'
    and not exists (
      select 1 from storage.objects
      where bucket_id = 'page-images' and name = images.path
    );

  select candidate into free_slot
  from generate_series(1, case image_type when 'logo' then 1 else 6 end) as candidate
  where not exists (
    select 1 from public.page_images as images
    where images.page_id = target_page and images.kind = image_type and images.slot = candidate
  )
  order by candidate
  limit 1;

  if free_slot is null then
    return;
  end if;

  return query
    insert into public.page_images as images (page_id, kind, slot, content_type, width, height, description)
    values (target_page, image_type, free_slot, mime, pixels_wide, pixels_high, caption)
    returning images.id, images.path;
end;
$$;

revoke execute on function
  public.reserve_page_image(uuid, public.image_kind, text, integer, integer, text)
  from public, anon, authenticated;
grant execute on function
  public.reserve_page_image(uuid, public.image_kind, text, integer, integer, text)
  to service_role;

drop function public.list_page_images(uuid);

create function public.list_page_images(page uuid)
returns table (
  id uuid,
  kind public.image_kind,
  width integer,
  height integer,
  description text
)
language sql
stable
security definer
set search_path = ''
as $$
  select images.id, images.kind, images.width, images.height, images.description::text
  from public.public_pages as pages
  join public.page_images as images on images.page_id = pages.id
  where pages.id = list_page_images.page
    and exists (select 1 from storage.objects where bucket_id = 'page-images' and name = images.path)
    and (pages.is_public or (pages.account_id = (select auth.uid()) and (select public.has_account())))
  order by images.kind, images.slot;
$$;

create index public_pages_directory_idx
  on public.public_pages (kind, created_at desc, id desc) where is_public;

create index public_pages_directory_trade_idx
  on public.public_pages (kind, trade, created_at desc, id desc) where is_public;

create function public.list_directory(
  trade_filter public.trade default null, after_page uuid default null
)
returns table (
  id uuid,
  display_name text,
  trade public.trade,
  summary text,
  professor boolean,
  image_id uuid,
  image_kind public.image_kind,
  image_width integer,
  image_height integer,
  image_description text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  wanted public.account_role;
  cursor_at timestamptz := 'infinity';
  cursor_id uuid := 'ffffffff-ffff-ffff-ffff-ffffffffffff';
  shown uuid[];
begin
  if not public.has_account() then
    return;
  end if;

  select case viewer.role when 'developer' then 'business'::public.account_role else 'developer'::public.account_role end
  into wanted
  from public.profiles as viewer
  where viewer.id = auth.uid();

  if list_directory.after_page is not null then
    select last_shown.created_at, last_shown.id
    into cursor_at, cursor_id
    from public.public_pages as last_shown
    where last_shown.id = list_directory.after_page and last_shown.kind = wanted;

    if not found then
      return;
    end if;
  end if;

  if list_directory.trade_filter is null then
    shown := array(
      select pages.id from public.public_pages as pages
      where pages.kind = wanted and pages.is_public
        and (pages.created_at, pages.id) < (cursor_at, cursor_id)
      order by pages.created_at desc, pages.id desc
      limit 21
    );
  else
    shown := array(
      select pages.id from public.public_pages as pages
      where pages.kind = wanted and pages.is_public and pages.trade = list_directory.trade_filter
        and (pages.created_at, pages.id) < (cursor_at, cursor_id)
      order by pages.created_at desc, pages.id desc
      limit 21
    );
  end if;

  return query
    select
      pages.id,
      profiles.display_name::text,
      pages.trade,
      left(split_part(coalesce(pages.story, pages.about)::text, E'\n', 1), 160),
      exists (
        select 1 from public.professors
        where professors.account_id = pages.account_id and professors.approved_at is not null
      ),
      card.id,
      card.kind,
      card.width,
      card.height,
      card.description::text
    from public.public_pages as pages
    join public.profiles on profiles.id = pages.account_id
    left join lateral (
      select images.id, images.kind, images.width, images.height, images.description
      from public.page_images as images
      where images.page_id = pages.id
        and exists (select 1 from storage.objects where bucket_id = 'page-images' and name = images.path)
      order by images.kind, images.slot
      limit 1
    ) as card on true
    where pages.id = any (shown)
    order by pages.created_at desc, pages.id desc;
end;
$$;

revoke execute on function
  public.require_photo_description(),
  public.list_page_images(uuid),
  public.list_directory(public.trade, uuid)
from public, anon, authenticated;

grant execute on function public.list_page_images(uuid) to anon, authenticated;

grant execute on function public.list_directory(public.trade, uuid) to authenticated;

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

    select profiles.display_name, concat_ws(E'\n', images.path, images.description)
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

    select
      profiles.display_name,
      problems.title,
      concat_ws(
        E'\n',
        'Ticket ' || problems.ticket_number,
        problems.description,
        problems.expected_result,
        problems.steps_to_reproduce,
        problems.technology,
        problems.link_url,
        problems.done_when
      )
    into new.target_name, new.target_title, new.target_text
    from public.problems
    join public.profiles on profiles.id = problems.business_id
    where problems.id = new.problem_id;
  end if;

  return new;
end;
$$;

notify pgrst, 'reload schema';
