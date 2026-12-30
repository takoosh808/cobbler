# 03-problems

A business posts a problem with a title, description, "done when" statement, reward in whole US dollars (1 to 100000) and a category, and can edit it or close it. Closing is final for the business: a closed problem cannot be edited or reopened by it, and nothing is deleted. Only cancelling a job (`05-delivery`) reopens a taken problem. Picking a developer (`05-delivery`) closes it and sets `taken`, which every account can read and no account can write; a closed problem that is taken is labelled "Taken". Once anyone has applied, a trigger refuses changes to the reward and "done when" (`PT423`, `terms-locked`); the edit form then shows them read only. Each earlier change to them bumps `terms_version`.

Every account with a profile can read every problem, closed ones included; visitors and unfinished accounts cannot. Only a business can insert, only the posting business can update, and only while the problem is open (row level security). Column grants keep the owner, order and times out of reach, and a trigger stamps `closed_at` with the database time. `category_filter` is a generated text copy of the category: under row level security only leakproof comparisons can use an index, and enum equality is not one, so browsing filters on the copy (add new categories to its `case`). `authenticated` runs with `plan_cache_mode = force_custom_plan`, so a generic plan cached for common categories is not reused for rare ones. `summary` is a generated copy of the start of the description; lists read it instead of the full text (`ProblemSummary`).

Text rules live in the `single_line_text` and `paragraph_text` database domains and match `schemas.ts`; change both.

New tables, sequences and functions in `public` grant nothing to `anon` or `authenticated` until a migration grants it.

Public surface: `index.ts` (server only): `browseProblems` (open only, optional category), `listOwnProblems`, `getProblem`, `createProblem`, `updateProblem`, `closeProblem`, plus `problemCategories` and `problemLimits`. Logic taking a client is in `problems.ts`. State is `{ status: "open" }` or `{ status: "closed", closedAt }`.

Lists are newest first, 20 per page (`src/shared/page.ts`). `next` is passed back as `after`.

Pages: `/problems` (open problems, `?category=` and `?after=`), `/problems/new`, `/problems/[problemId]/edit` and `/my-problems`, built in `screens.tsx` with client forms and server actions in `actions.ts`. Signed-out visitors are redirected to `/sign-in` and unfinished accounts to `/finish-account`. Posting and `/my-problems` are for businesses; anyone but the owner gets the not found page on edit. `/problems/[problemId]` is built in `04-applications`, which may import this feature but not the other way round.

The journeys for this stage are in `tests/e2e/problems.e2e.ts`.
