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

```sql
select ordinal, developer_id, developer_name, business_id, business_name, title from public.completed_jobs
where developer_name = '<name>' or business_name = '<name>';
select ordinal, business_id, business_name, title from public.cancelled_jobs
where business_name = '<name>';
select id, reporter_name, target_name, target_title, target_text, details from public.reports
where '<name>' in (reporter_name, target_name) or strpos(concat_ws(' ', target_title, target_text, details), '<name>') > 0;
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

Auth keeps log rows with the email address after a deletion. To remove them, run `delete from auth.audit_log_entries where payload->>'actor_username' = '<email>';`. An administrator action on the account can be in other rows. Find them with `select * from auth.audit_log_entries where payload::text like '%<email>%';`. The logs and backups of Supabase, Vercel, Cloudflare and the email service are separate.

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
