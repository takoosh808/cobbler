create function public.reserve_page_image(
  target_page uuid, image_type public.image_kind, mime text, pixels_wide integer, pixels_high integer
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
    insert into public.page_images as images (page_id, kind, slot, content_type, width, height)
    values (target_page, image_type, free_slot, mime, pixels_wide, pixels_high)
    returning images.id, images.path;
end;
$$;

revoke execute on function public.reserve_page_image(uuid, public.image_kind, text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.reserve_page_image(uuid, public.image_kind, text, integer, integer)
  to service_role;

create or replace function public.list_page_images(page uuid)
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
    and exists (select 1 from storage.objects where bucket_id = 'page-images' and name = images.path)
    and (pages.is_public or (pages.account_id = (select auth.uid()) and (select public.has_account())))
  order by images.kind, images.slot;
$$;

create or replace function public.read_page_image(image uuid)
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
    and exists (select 1 from storage.objects where bucket_id = 'page-images' and name = images.path)
    and (pages.is_public or (pages.account_id = (select auth.uid()) and (select public.has_account())));
$$;

notify pgrst, 'reload schema';
