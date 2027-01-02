# 12-pilot

The owner of the site reads four numbers about the pilot. They contain no personal data.

## Read the counts (site owner)

Open the SQL editor in the Supabase dashboard and run this.

```sql
select * from site_owner.pilot_counts;
```

| Column | Value |
|---|---|
| `jobs_with_developer` | jobs that a developer was picked for or accepted |
| `completed_jobs` | jobs with a completed job record |
| `vendor_pages` | vendor pages that are on |
| `developer_pages` | developer pages that are on |

Each job counts one time, also after a cancellation and a second pick. A job that was cancelled and has no developer now still counts. Sent jobs and jobs with no pay count too. A job with no pay is complete when the vendor accepts the work. A paid job is complete after both persons confirm the payment, or when the payment period ends. Such a job also counts when its record shows "Delivered, payment unconfirmed".

A job stays in `jobs_with_developer` after an account or the job is deleted. A job stays in `completed_jobs` once it has a completed job record.

The counts are for the whole site, and they include test jobs and test pages. Deleting a test account does not remove its jobs from the counts. Before the pilot starts, run the query and write down the numbers. Subtract them from later results for the two job counts. For the page counts, turn off test pages.

## Database rules

A trigger on `jobs` writes the job id to `site_owner.picked_jobs` at the first pick or acceptance. The table holds only ids. The migration fills it from the jobs and records that exist. Jobs that were deleted before the migration and have no completed record cannot be counted.

`site_owner` is a schema that the API does not serve (`supabase/config.toml`). No API role, including the secret key, can read it. The table, trigger and view are in `supabase/migrations/20270112000000_pilot_counts.sql`. The feature has no application code.

## The rest of the pilot

At least 10 developers and 10 vendors need a page that is on. The owner invites them and then decides about the next version from these numbers.
