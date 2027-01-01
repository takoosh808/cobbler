# 09-professors

A vendor can ask to be a professor. Only the site owner can approve or remove a professor. Only an approved professor can post a job with no pay (`03-problems`).

## Database rules

`professors` has one row for each account that asked: `details` (1 to 500 characters, `paragraph_text` rules), `requested_at` and `approved_at`. Row level security lets a vendor insert only its own row, and only with `details`. An account can read only its own row. No account has an update or delete grant.

The triggers `problems_unpaid_needs_professor` and `problems_unpaying_needs_professor` refuse a job with no pay (`42501`) when the owner of the job is not approved. They apply also to SQL from the dashboard.

When an approval is removed, a trigger closes the open unpaid jobs of that account. Jobs that have a developer continue. The trigger `problems_unpaid_stays_closed` stops such a job from opening again, after a cancellation or after the developer account is deleted.

## Approve and remove (site owner)

Open the SQL editor in the Supabase dashboard. Read the requests that wait.

```sql
select professors.account_id, profiles.display_name, users.email, professors.requested_at, professors.details
from public.professors
join public.profiles on profiles.id = professors.account_id
join auth.users on users.id = professors.account_id
where professors.approved_at is null
order by professors.requested_at;
```

The site does not check who a person is. Check the request outside the site, for example with an email to the school.

To approve, run `update public.professors set approved_at = now() where account_id = '<id>';`.

To refuse or remove, run `delete from public.professors where account_id = '<id>';`. The account can then ask again.

## Code

The public surface is `index.ts` (server only): `getProfessorStatus` (`none`, `waiting` or `approved`), `requestProfessor`, `professorLimits` and `ProfessorSection`. Logic that takes a client is in `professors.ts`. `/profile` shows the section to a vendor. The problem forms show the "No pay" control to an approved professor.
