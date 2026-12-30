# 06-moderation

A signed-in account with a profile can report a problem or an account. A report has these items:

- one target: a problem or an account
- a reason: `spam`, `scam`, `payment`, `offensive` or `other`
- details (1 to 1000 characters, `paragraph_text` rules)

An account cannot report itself or its own problem. It can have only one open report for each target. A report is open until the owner sets `resolved_at`. An account can send 10 reports in 24 hours.

When a report is made, the database keeps a copy of the names, and of the reported problem or profile text (`reporter_name`, `target_kind`, `target_name`, `target_title`, `target_text`). If an account is deleted, its reports and the reports about it stay. Only the references become empty.

Accounts can insert into `public.reports` only. No account can read, change or delete a report, also not its own. Thus an insert must not request the new row.

The public surface is `index.ts` (server only): `report`, `reportAction`, `reportReasons` and `reportLimits`. Logic that takes a client is in `reports.ts`. The errors are `invalid-input`, `unauthenticated`, `forbidden`, `not-found`, `already-reported`, `rate-limited` and `unavailable`. A client component must import values from `schemas.ts` or get them as props.

## Report form

`ReportSection` shows a closed control with the form. It is on these pages:

- the problem page, for all members but the owner of the problem
- `/profiles/[accountId]`, for all members but that account

A client component must not import `index.ts`, so `report-section.tsx` gives the reasons and the limit to the form as props.

## Terms and privacy

`/terms` and `/privacy` are public. `terms-screen.tsx` and `privacy-screen.tsx` contain the text. The footer of `AppShell` links to them from every page. Both pages show "Draft". The owner must review them and add the operator name, a contact, legal terms and the email service before launch.

Change the text when the app stores new data, or when a limit or time limit changes.

## Read and close reports

The owner does this in the Supabase dashboard. Open the SQL editor and run this query.

```sql
select id, created_at, reason, details, reporter_name, reporter_id,
  target_kind, target_name, target_title, target_text, problem_id, account_id
from public.reports
where resolved_at is null
order by created_at;
```

To close a report, run `update public.reports set resolved_at = now() where id = '<id>';`. The system does not tell the owner about a new report.
