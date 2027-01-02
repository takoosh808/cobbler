# 03-problems

A business posts a problem. A problem is a work ticket with these items:

- a ticket number (6 digits)
- a title
- a type: `bug`, `new-feature`, `change` or `task`
- a priority: `low`, `normal` or `high`
- the current result (column `description`)
- the expected result
- a "done when" statement
- steps to reproduce (only a bug has them, and it must)
- the technology used and one https link (optional)
- a reward in whole US dollars (1 to 100000), or no pay
- a category

No pay is `reward_usd` null. The pages show it as "Unpaid, for experience" (`formatReward`). Only an approved professor can post it (`09-professors`).

The database makes the ticket number. It is random, so it does not show how many jobs the site has.

A problem from before the tickets has no type, priority or expected result. It shows its description, and it keeps the short edit form. A problem cannot gain or lose the ticket fields. The database refuses a new problem without them from a signed-in account.

The business can edit the problem or close it. A close is final for the business. The business cannot edit or reopen a closed problem. Nothing is deleted. Only the cancellation of a job (`05-delivery`) reopens a taken problem.

When the business picks a developer (`05-delivery`), the problem closes and gets `taken`. Every account can read `taken`, and no account can write it. A closed problem that is taken has the label "Taken".

After a developer applies, a trigger refuses changes to the reward, "done when" and the expected result (`PT423`, `terms-locked`). The edit form then shows them as read only. Each earlier change to them increases `terms_version`.

Every account with a profile can read every problem, open or closed, except a job that was sent to one developer (`11-direct-jobs`). Only its two parties can read that one. Visitors and unfinished accounts cannot read the table. They can read the open problems of a vendor whose public page is on (`07-public-pages`). Row level security lets only a business insert. It lets only the business that posted the problem update it, and only while the problem is open. Column grants protect the owner, order and times. A trigger sets `closed_at` to the database time.

A save from the edit form must not overwrite a newer change. The form keeps the `updated_at` that it was opened with, and `updateProblem` writes only if the row still has that value. The check is part of the update, so it is atomic. A stale save fails with `problem-changed`. A close does not check it.

`category_filter` is a generated text copy of the category. Under row level security, only leakproof comparisons can use an index. Enum equality is not leakproof, so the browse function filters on the copy. Add each new category to its `case`.

`authenticated` uses `plan_cache_mode = force_custom_plan`. Thus the database does not use a cached generic plan for common categories on rare categories. `summary` is a generated copy of the start of the description. Lists read it instead of the full text (`ProblemSummary`).

Text rules are in the `single_line_text` and `paragraph_text` database domains. They agree with `schemas.ts`. Change both.

New tables, sequences and functions in `public` give no access to `anon` or `authenticated` until a migration grants it.

A business can post 30 problems in 24 hours (`context/shared.md`).

The public surface is `index.ts` (server only). It has `browseProblems` (open only, optional category), `listOwnProblems`, `getProblem`, `createProblem`, `updateProblem` and `closeProblem`. It also has `problemCategories` and `problemLimits`. Logic that takes a client is in `problems.ts`. The state is `{ status: "open" }` or `{ status: "closed", closedAt }`.

Lists show the newest items first, 20 on each page (`src/shared/page.ts`). Pass `next` back as `after`.

The pages are these:

- `/problems` shows open problems (`?category=`, `?type=` and `?after=`). The type filter uses `type_filter`, for the same reason as `category_filter`.
- `/problems/new`, `/problems/[problemId]/edit` and `/my-problems` are in `screens.tsx`. Client forms and server actions are in `actions.ts`.

The ticket form shows the steps to reproduce only for a bug, and hides the reward when "No pay" is checked (`context/shared.md`). The browser does not require these hidden fields. The server checks them.

The app redirects signed-out visitors to `/sign-in` and unfinished accounts to `/finish-account`. Only a business can post a problem and use `/my-problems`. On the edit page, anyone but the owner gets the not found page. `04-applications` builds `/problems/[problemId]`. It can import this feature, but this feature cannot import it.

The journeys for this stage are in `tests/e2e/problems.e2e.ts`.

After the migration of the tickets is on the hosted database, the old code cannot post a problem. Apply the migration and deploy the new code together.
