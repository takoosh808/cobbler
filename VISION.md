# Cobbler: vision

## End goal
A small business posts a real problem with a small reward. A developer looking for experience claims it, delivers a fix, and earns a public record of the work.

## Final working product (v1)
A deployed web app where this whole path works with real accounts:

1. A business signs up and posts a problem with a reward amount and a "done when" statement.
2. A developer signs up, browses open problems and applies.
3. The business picks one developer.
4. The developer submits the work (link and notes).
5. The business accepts it or asks for changes.
6. Payment happens off the site. Both sides confirm it, and the job appears on the developer's profile.

**Not in v1:** built-in payments, chat, mobile apps, automated matching.

**Defaults to change if wrong:** users are 18 or older; Next.js and TypeScript, Supabase (database and login), Vercel (hosting); public GitHub repo.

## Types are the context
The code is TypeScript and React, and its types should explain it without comments:
- TypeScript strict mode. Lint bans `any`, type assertions and ignore directives.
- Database types are generated from the schema, never written by hand.
- Outside data (forms, requests, database results) is validated where it enters.
- Each state, such as a job's status, is a type that rules out invalid combinations.

## What 10/10 means
Every criterion for the stage passes with evidence (a test run, CI link or screenshot), and the review agent has no open blocker or major finding. There is no partial credit.

If the same criterion fails three rounds in a row, the loop stops and asks you.

## Stages and acceptance criteria

### Stage 1: foundation and guardrails
1. A direct push to `main` is rejected.
2. A pull request cannot merge with a failing check.
3. A pull request containing a code comment fails lint.
4. A pull request that edits lint rules, CI workflows or guardrail files fails a check that the pull request itself cannot change.
5. The agents' credentials cannot change branch rules.
6. CodeQL, Dependabot, secret scanning and push protection are on.
7. The numbered folders and `context/` exist, and CI checks that every feature folder has a context file.
8. CI type-checks in strict mode, and lint rejects `any`, type assertions and ignore directives.

### Stage 2: accounts and profiles
1. Business and developer can sign up, sign in and sign out.
2. Each can edit only their own profile, proven by tests against the database.
3. Signup requires confirming age 18 or older.

### Stage 3: problems and applications
1. A business can create, edit and close its own problems.
2. A developer can browse, filter and apply once per problem.
3. Applications are visible only to the applicant and the posting business.

### Stage 4: delivery and reputation
1. The path pick, submit, request changes, accept and confirm payment works end to end.
2. Invalid jumps between those states are rejected by the server.
3. Only completed jobs appear on a developer profile.

### Stage 5: hardening and launch
1. An end-to-end test runs the full v1 path on the deployed site.
2. Lighthouse mobile scores are 90 or higher for performance and accessibility on main pages.
3. No high or critical security alerts are open.
4. Inputs are validated on the server, and posting and applying are rate limited.
5. Users can report a problem or a person, and terms and privacy pages are live.

## Loop
Create → verify → test → fix, repeated until 10/10 → ship (pull request, your merge).

## Agents
All five have the same permissions.

| Agent | Job |
|---|---|
| Frontend | Pages and components |
| Backend | Data, access rules, server logic |
| Design | Layout, visual system, accessibility |
| Verification | Checks each criterion and records the evidence |
| Review | Outside antagonist |

**Review agent isolation:** it starts in a fresh context every round. It receives only this file and the code under review, never the builders' conversations, plans or explanations. It does not build or fix. It attacks three things:

- **Completeness:** missing states, dead ends, criteria met in name only.
- **Security:** reading or changing other users' data, bypassing state rules, leaked secrets, abuse.
- **Performance:** slow pages, unbounded queries, missing indexes, oversized bundles.

Each finding states a severity and how to reproduce it.

## Code layout
```
context/                short .md files, one per area
src/features/
  01-accounts/
  02-profiles/
  03-problems/
  04-applications/
  05-delivery/
  06-moderation/
src/shared/
app/                    routes only, no business logic
tests/
```

## Guardrails
- No code comments, enforced by lint.
- Changes reach `main` only through pull requests.
- Only you change guardrail files.
