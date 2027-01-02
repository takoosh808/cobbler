# 06-moderation

A signed-in account with a profile can report a problem, an account or a page image. A report has these items:

- one target: a problem, an account or an image of a page that is on
- a reason: `spam`, `scam`, `payment`, `offensive` or `other`
- details (1 to 1000 characters, `paragraph_text` rules)

An account cannot report itself, its own problem or its own image. For an image, `target_text` is the file name, and on the next line the description, if there is one. To remove a reported image, see `context/08-page-images.md`. It can have only one open report for each target. A report is open until the owner sets `resolved_at`. An account can send 10 reports in 24 hours.

When a report is made, the database keeps a copy of the names, and of the reported problem, profile or public page text (`reporter_name`, `target_kind`, `target_name`, `target_title`, `target_text`). If an account is deleted, its reports and the reports about it stay. Only the references become empty.

Accounts can insert into `public.reports` only. No account can read, change or delete a report, also not its own. Thus an insert must not request the new row.

The public surface is `index.ts` (server only): `report`, `reportAction`, `reportReasons` and `reportLimits`. Logic that takes a client is in `reports.ts`. The errors are `invalid-input`, `unauthenticated`, `forbidden`, `not-found`, `already-reported`, `rate-limited` and `unavailable`. A client component must import values from `schemas.ts` or get them as props.

## Report form

`ReportSection` shows a closed control with the form. It is on these pages:

- the problem page, for all members but the owner of the problem
- `/profiles/[accountId]`, for all members but that account

A client component must not import `index.ts`, so `report-section.tsx` gives the reasons and the limit to the form as props.

## Terms and privacy

`/terms` and `/privacy` are public. `terms-screen.tsx` and `privacy-screen.tsx` contain the text. The footer of `AppShell` links to them from every page. They name the operator, a contact, the law of the State of Washington and Gmail. The owner approved the text. It has no liability or dispute rules, so the owner must get legal advice before many people use the site.

Change the text when the app stores new data, or when a limit or time limit changes.

## Remove a name on request

Completed job records, cancellation records and reports keep display names from the time when the database wrote them. A new display name or a deleted account does not change them. When a person asks, the owner removes the name in the SQL editor.

Use the name in the record, which can be an old name. Names are not unique. First find the rows and make sure that they are about that person. The id of a live account must agree with the address of its profile, `/profiles/<account id>`. The id of a deleted account is empty.

A name or an email address can contain an apostrophe. Thus put it between `$v$` marks, not between apostrophes. If the value contains `$v$`, use a different mark.

```sql
select ordinal, developer_name, business_name, title from public.completed_jobs
where (developer_id is null and developer_name = $v$<name>$v$) or (business_id is null and business_name = $v$<name>$v$);
select ordinal, business_name, title from public.cancelled_jobs
where business_id is null and business_name = $v$<name>$v$;
select ordinal, developer_id, developer_name, business_id, business_name, title from public.completed_jobs
where developer_name = '<name>' or business_name = '<name>';
select ordinal, business_id, business_name, title from public.cancelled_jobs
where business_name = '<name>';
select id, reporter_name, target_name, target_title, target_text, details from public.reports
where $v$<name>$v$ in (reporter_name, target_name) or strpos(concat_ws(' ', target_title, target_text, details), $v$<name>$v$) > 0;
```

Then change only those rows.

```sql
update public.completed_jobs set developer_name = 'Removed' where ordinal in (<ordinals>);
update public.completed_jobs set business_name = 'Removed' where ordinal in (<ordinals>);
update public.cancelled_jobs set business_name = 'Removed' where ordinal in (<ordinals>);
update public.reports set reporter_name = 'Removed' where id = '<id>';
update public.reports set target_name = 'Removed' where id = '<id>';
```

A job title or the text of a report can also contain the name. Edit `title`, `target_title`, `target_text` or `details` in the same way.

Auth keeps log rows with the email address after a deletion. To remove them, run `delete from auth.audit_log_entries where payload->>'actor_username' = $v$<email>$v$;`. An administrator action on the account can be in other rows. Find them with `select * from auth.audit_log_entries where strpos(payload::text, $v$<email>$v$) > 0;`. The logs and backups of Supabase, Vercel, Cloudflare and the email service are separate.

## Read and close reports

The owner does this in the Supabase dashboard. Open the SQL editor and run this query.

```sql
select id, created_at, reason, details, reporter_name, reporter_id,
  target_kind, target_name, target_title, target_text, problem_id, account_id, image_id
from public.reports
where resolved_at is null
order by created_at;
```

To close a report, run `update public.reports set resolved_at = now() where id = '<id>';`. The system does not tell the owner about a new report.

## Act on a report

Use these steps in the SQL editor. They find rows by id only. Thus an apostrophe in a name or a text cannot break a statement. Replace only the part between `<` and `>` with an id, and run one statement at a time. Then close the report.

The report has `problem_id` for a problem or a sent job, `account_id` for an account, and `image_id` for an image (`context/08-page-images.md`). All are empty when the target is deleted. To get the account of a problem or an image, run one of these.

```sql
select business_id from public.problems where id = '<problem id>';
select pages.account_id from public.page_images as images join public.public_pages as pages on pages.id = images.page_id where images.id = '<image id>';
```

### Close a problem or a sent job

```sql
update public.problems set closed_at = now() where id = '<problem id>' and closed_at is null;
```

`UPDATE 0` means that nothing changed: the id is wrong, or the problem is closed already. A problem that has a developer is closed already. Unless it is a sent job, it opens again after a cancellation or the deletion of that developer. To stop that, remove the problem.

The problem takes no applications, and the developer cannot accept or refuse a sent job. It leaves the list of open problems and the public page. The vendor cannot edit or open it again.

A close does not hide the text. Signed-in members with the address can still read it. For a sent job, these are only its two parties. A job that has a developer continues. To remove a link, remove the problem.

### Remove a problem or a sent job

You cannot undo this. The records of completed and cancelled jobs stay, with a copy of the title. If the title must also go, get their numbers before the removal.

```sql
select ordinal, title from public.completed_jobs where problem_id = '<problem id>';
select ordinal, title from public.cancelled_jobs where problem_id = '<problem id>';
```

Then remove the problem.

```sql
delete from public.problems where id = '<problem id>';
```

This also removes its applications and its jobs, with the delivery link, notes and feedback. An unfinished job leaves no record, also when the work was accepted. Completed and cancelled records lose the link to the problem. Reports keep their copy of the text. The pilot counts do not change.

To change the titles, use the numbers from before.

```sql
update public.completed_jobs set title = 'Removed' where ordinal in (<ordinals>);
update public.cancelled_jobs set title = 'Removed' where ordinal in (<ordinals>);
```

A record of a sent job already has the title "Job sent to one developer".

### Clear a bio or a website

```sql
update public.profiles set bio = '' where id = '<account id>';
update public.profiles set website_url = null where id = '<account id>';
```

Each statement removes that field only. The account can write it again. The text of a public page is separate (see below). Reports keep their copy.

### Clear the text of a public page

A report about a person also has the text of the public page: story, goods, address and opening hours of a vendor, or the about text of a developer. Find the page by the account id.

```sql
select id, kind, is_public, story, goods, address, opening_hours, about from public.public_pages where account_id = '<account id>';
```

No row means that the account has no page. Turn the page off, then replace its text. The fields cannot be empty. Run the statement for the `kind` of the page. The other one shows `UPDATE 0`.

```sql
update public.public_pages set is_public = false where account_id = '<account id>';
update public.public_pages set story = 'Removed', goods = 'Removed', address = 'Removed', opening_hours = 'Removed' where account_id = '<account id>' and kind = 'business';
update public.public_pages set about = 'Removed' where account_id = '<account id>' and kind = 'developer';
```

The account can write the text and turn the page on again. Logos and photos are separate (`context/08-page-images.md`).

### Replace a display name

```sql
update public.profiles set display_name = 'Removed' where id = '<account id>';
```

Job records and reports keep a copy of the old name. Replace the copies too.

```sql
update public.completed_jobs set developer_name = 'Removed' where developer_id = '<account id>';
update public.completed_jobs set business_name = 'Removed' where business_id = '<account id>';
update public.cancelled_jobs set business_name = 'Removed' where business_id = '<account id>';
update public.reports set reporter_name = 'Removed' where reporter_id = '<account id>';
update public.reports set target_name = 'Removed'
where account_id = '<account id>'
  or problem_id in (select id from public.problems where business_id = '<account id>')
  or image_id in (
    select images.id from public.page_images as images
    join public.public_pages as pages on pages.id = images.page_id
    where pages.account_id = '<account id>'
  );
```

The account can change its name again.

### Delete an account

You cannot undo this. A deletion does not stop the person. The person can sign up again.

First get the display name, the email address and the rows that keep the name or a title. You cannot find these rows by account id after the deletion. A report about a problem or an image that is already removed is not in this list. Find it by name in "Remove a name on request".

```sql
select display_name from public.profiles where id = '<account id>';
select email from auth.users where id = '<account id>';
select ordinal, developer_id = '<account id>' as as_developer, title from public.completed_jobs
where '<account id>' in (developer_id, business_id);
select ordinal, title from public.cancelled_jobs where business_id = '<account id>';
select developer_id, title from public.jobs where business_id = '<account id>' and state = 'accepted';
select id, reporter_id = '<account id>' as as_reporter from public.reports
where reporter_id = '<account id>' or account_id = '<account id>'
  or problem_id in (select id from public.problems where business_id = '<account id>')
  or image_id in (
    select images.id from public.page_images as images
    join public.public_pages as pages on pages.id = images.page_id
    where pages.account_id = '<account id>'
  );
```

Then delete the account.

```sql
delete from auth.users where id = '<account id>';
```

The person is signed out at once, and the email address is free for a new sign up. This also removes:

- the profile, the public page and the professor approval
- the logo and photos. The cron job deletes the files (`context/08-page-images.md`)
- the problems that the account posted, with their applications and jobs
- the jobs that were sent to the account
- the applications and jobs of the account as a developer

Thus the other party of a job loses its job page. If you delete the developer of an unfinished job, the problem of the vendor opens again. A sent job does not open again.

Completed and cancelled records, reports and the pilot counts stay. If you delete the vendor of an accepted job, the job gets a record "Delivered, payment unconfirmed". No other unfinished job leaves a record.

That record is new, thus the queries before the deletion do not show it. It has the name of the vendor and the title of the job (`Job sent to one developer` for a sent job). If the query for accepted jobs gave a row, run this for each `developer_id` after the deletion.

```sql
select ordinal, business_name, developer_name, title from public.completed_jobs
where developer_id = '<developer id>' and business_id is null and not payment_confirmed
order by ordinal desc;
```

Other deleted vendors can have rows here. Compare `business_name` with the display name from before. To remove the name or the title, change the row by its number.

```sql
update public.completed_jobs set business_name = 'Removed' where ordinal in (<ordinals>);
update public.completed_jobs set title = 'Removed' where ordinal in (<ordinals>);
```

To remove the name or a title from what stays, use the rows and the email address from before in "Remove a name on request".
