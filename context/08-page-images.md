# 08-page-images

The owner of a public page can add and remove one logo and at most 6 photos. Each new photo of a developer needs a description of 1 to 150 characters (one line). A trigger refuses a photo without it. Screen readers read the description as the text of the image. The owner can change a description and cannot empty it. Photos from before this rule have no description until the owner adds one on the edit page.

## Rules

- The browser makes an image smaller before upload (logo 512 pixels PNG, photo 1600 pixels JPEG). It accepts JPEG, PNG and WebP. Thus adding an image needs JavaScript. With JavaScript off, the form says so and sends nothing. A submit before the page is ready waits and then uploads.
- The server reads the bytes, not the name. It accepts JPEG and PNG of 900000 bytes or less and 2000 pixels or less on each side (`bytes.ts`, `schemas.ts`).
- Sharp decodes the cleaned pixels before reservation. A broken image cannot take a slot.
- The server keeps only the parts of the file that draw the picture. EXIF, XMP, comments, text and all data after the end of the image are removed. Colour profiles are also removed.
- `public.page_images` has one row for each image. The unique slot and its check limit the count in the database.
- The server calls `reserve_page_image` once per upload. A transaction lock serializes reservations for the same page. Only files present in Storage appear in lists or image reads. Failed uploads release their slot with one retry. The next reservation for that page and kind reclaims slots missing a file for over five minutes.
- A matching ETag returns 304 without downloading bytes after the database verifies visibility and file presence. Hidden or removed images still return 404 to visitors.
- An owner can add 40 images in 24 hours, also after removals. `public.image_uploads` counts them. This stops a loop of add and remove, which fills the removal list.
- The bucket `page-images` is private. It has the same size and type limits. A restrictive storage policy refuses all requests of visitors and members, also of the owner. Only the server writes and reads files, with `SUPABASE_SECRET_KEY`.
- The owner is checked with the session of the user before the server uses that key. Members cannot insert rows. The owner can delete a row. A developer can change only the description of a photo.
- `/images/[imageId]` checks access on each request (`read_page_image`). An image of a page that is off goes only to its owner. The browser must ask again each time (`private, no-cache`).
- `/images/[imageId]/card` gives a smaller WebP copy for the directory cards, with the same access check. It makes the copy on each request.
- `anon` can run `list_page_images` and `read_page_image` only.

Without the secret key or the migration, public pages show no images and the edit page says that images are not available.

## Deletion of files

When a row is deleted, also by the deletion of a page or an account, a trigger puts the file name in `public.image_removals`. The image stops showing at once. The cron job `purge-removed-images` runs each minute and asks Storage to delete each file. It removes a name from the list when the file is gone and the name is older than 5 minutes. The database cannot delete a file without the two secrets below. Do not delete rows of `storage.objects` with SQL, because the file then stays.

## Hosted steps

1. Apply the migrations (`npx supabase db push`) before deploying the application. The cleanup job skips files already gone when selecting its next batch of 100.
2. In the SQL editor, save the two secrets that the cron job uses. Use the project URL and the `sb_secret_` key.

```sql
select vault.create_secret('https://<ref>.supabase.co', 'storage_url');
select vault.create_secret('<secret key>', 'storage_key');
```

3. Make sure that `SUPABASE_SECRET_KEY` is set in Vercel.
4. Check the job. `select jobname, active from cron.job;` must show `purge-removed-images` as active. After a test removal, `select path from public.image_removals;` must become empty in less than 10 minutes.

## Remove a reported image

Read the open reports (`context/06-moderation.md`). The report has the image id, the file name and the description, if there is one. To see the image, open `/images/<image id>` while the page is on, or open the bucket `page-images` in the dashboard. To remove it, run this in the SQL editor.

```sql
delete from public.page_images where id = '<image id>';
update public.reports set resolved_at = now() where id = '<report id>';
```

The owner of the page can add a different image. You can delete the account (`context/06-moderation.md`), but the person can sign up again.
