create or replace function public.purge_removed_images()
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

  for removal in
    select removals.path
    from public.image_removals as removals
    where exists (
      select 1 from storage.objects
      where objects.bucket_id = 'page-images' and objects.name = removals.path
    )
    order by removals.queued_at, removals.path
    limit 100
  loop
    perform net.http_delete(
      url => storage_url || '/storage/v1/object/page-images/' || removal.path,
      headers => jsonb_build_object('apikey', storage_key, 'Authorization', 'Bearer ' || storage_key)
    );
  end loop;
end;
$$;
