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

Completed job records stay after an account is deleted, so they stay in both job counts. Other jobs of a deleted account are deleted, so they leave `jobs_with_developer`.

## Database rules

`site_owner` is a schema that the API does not serve (`supabase/config.toml`). No API role, including the secret key, can read it. The view is in `supabase/migrations/20270112000000_pilot_counts.sql`. The feature has no application code.

## The rest of the pilot

At least 10 developers and 10 vendors need a page that is on. The owner invites them and then decides about the next version from these numbers.
