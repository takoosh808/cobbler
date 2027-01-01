# Cobbler task index

Start with the [current handoff](current.md) or the [12-stage plan](../README.md#project-plan).

Find the task below and open its guide. Follow only the linked inputs needed for the change. Run checks from the repository root with the [project setup](../README.md). See [architecture](architecture.md) for local services and test scope.

This [ICM](https://github.com/RinDig/icm-architect) catalog mirrors tracked folders under `context/` so source paths and existing feature guides stay in place. This file covers the repository root and the context folder itself.

For scope, read [stage criteria](../VISION.md). For security reports, see [security policy](../SECURITY.md). For review responsibilities, see [project instructions](../CLAUDE.md).

## Feature changes

- [Sign up, sign in, verify email or recover access](src/features/01-accounts/context.md) - `src/features/01-accounts`
- [Edit a member profile](src/features/02-profiles/context.md) - `src/features/02-profiles`
- [Post, browse or close problems](src/features/03-problems/context.md) - `src/features/03-problems`
- [Read a problem, edit it or apply](src/features/04-applications/context.md) - `src/features/04-applications`
- [Pick a developer, review work or confirm payment](src/features/05-delivery/context.md) - `src/features/05-delivery`
- [Report content or read policies](src/features/06-moderation/context.md) - `src/features/06-moderation`
- [Publish or hide a neighbor page](src/features/07-public-pages/context.md) - `src/features/07-public-pages`
- [Upload, serve or remove images](src/features/08-page-images/context.md) - `src/features/08-page-images`
- [List vendors or developers](src/features/10-directories/context.md) - `src/features/10-directories`
- [Read the pilot counts](12-pilot.md) - site owner, in the database only

## Routes and browser behavior

- [View my applications](app/applications/context.md) - `app/applications`
- [Verify email links](app/auth/context.md) - `app/auth`
- [Confirm an email link](app/auth/confirm/context.md) - `app/auth/confirm`
- [Complete account setup](app/finish-account/context.md) - `app/finish-account`
- [Request password recovery](app/forgot-password/context.md) - `app/forgot-password`
- [Serve page images](app/images/context.md) - `app/images`
- [Fetch an image by ID](app/images/%5BimageId%5D/context.md) - `app/images/[imageId]`
- [Serve a smaller card image](app/images/%5BimageId%5D/card/context.md) - `app/images/[imageId]/card`
- [List my jobs](app/jobs/context.md) - `app/jobs`
- [Review a specific job](app/jobs/%5BjobId%5D/context.md) - `app/jobs/[jobId]`
- [Find a vendor](app/vendors/context.md) - `app/vendors`
- [Find a developer](app/developers/context.md) - `app/developers`
- [Handle invalid links](app/link-error/context.md) - `app/link-error`
- [List my postings](app/my-problems/context.md) - `app/my-problems`
- [Find a neighbor page](app/neighbors/context.md) - `app/neighbors`
- [Render a public page](app/neighbors/%5BpageId%5D/context.md) - `app/neighbors/[pageId]`
- [Find a public job](app/open-jobs/context.md) - `app/open-jobs`
- [Render a public job](app/open-jobs/%5BjobId%5D/context.md) - `app/open-jobs/[jobId]`
- [Read the privacy policy](app/privacy/context.md) - `app/privacy`
- [Browse problems](app/problems/context.md) - `app/problems`
- [View a problem and apply](app/problems/%5BproblemId%5D/context.md) - `app/problems/[problemId]`
- [Edit a posting](app/problems/%5BproblemId%5D/edit/context.md) - `app/problems/[problemId]/edit`
- [Post a problem](app/problems/new/context.md) - `app/problems/new`
- [View my work history](app/profile/context.md) - `app/profile`
- [Edit my profile](app/profile/edit/context.md) - `app/profile/edit`
- [Manage my public page](app/profile/public-page/context.md) - `app/profile/public-page`
- [Find a member profile](app/profiles/context.md) - `app/profiles`
- [View a member's work history](app/profiles/%5BaccountId%5D/context.md) - `app/profiles/[accountId]`
- [Choose a new password](app/reset-password/context.md) - `app/reset-password`
- [Sign in](app/sign-in/context.md) - `app/sign-in`
- [Register an account](app/sign-up/context.md) - `app/sign-up`
- [Read the terms](app/terms/context.md) - `app/terms`

## Shared code and presentation

- [Application code](src/context.md) - `src`
- [Feature boundaries](src/features/context.md) - `src/features`
- [Shared validation and helpers](src/shared/context.md) - `src/shared`
- [Session refresh and Supabase clients](src/shared/supabase/context.md) - `src/shared/supabase`
- [Shared controls and layouts](src/shared/ui/context.md) - `src/shared/ui`
- [Route ownership and global styles](app/context.md) - `app`
- [Local typography](app/fonts/context.md) - `app/fonts`
- [Static files](public/context.md) - `public`
- [Logos and progress artwork](public/brand/context.md) - `public/brand`

## Database and email

- [Local backend settings](supabase/context.md) - `supabase`
- [Schema and access rules](supabase/migrations/context.md) - `supabase/migrations`
- [Confirmation and recovery mail](supabase/templates/context.md) - `supabase/templates`

## Verification and repository policy

- [Agent roles](.claude/context.md) - `.claude`
- [Verification and review](.claude/agents/context.md) - `.claude/agents`
- [Repository ownership and dependency updates](.github/context.md) - `.github`
- [Continuous integration and security checks](.github/workflows/context.md) - `.github/workflows`
- [Repository checks and test runners](scripts/context.md) - `scripts`
- [File and ownership policy](scripts/lib/context.md) - `scripts/lib`
- [Guardrail regression tests](scripts/tests/context.md) - `scripts/tests`
- [Test selection](tests/context.md) - `tests`
- [Database permissions and state transitions](tests/db/context.md) - `tests/db`
- [Browser journeys](tests/e2e/context.md) - `tests/e2e`
- [Lint and TypeScript safeguards](tooling/context.md) - `tooling`
- [Local ESLint rules](tooling/eslint/context.md) - `tooling/eslint`
- [JSON type safety](tooling/types/context.md) - `tooling/types`

## Check the map

Run `node scripts/check-files.mjs` and `node scripts/check-context.mjs`. Verify changed links separately by following a task from this index to its source and check.
