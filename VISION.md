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

## Night market (version 2)
The product name on screen is vend/r, until the owner changes it. On screen, a business is a "vendor". The database keeps the role `business`.

The look is a night market: a dark street, paper notes, painted wood signs, paper lanterns and a serif font. Job steps are tickets on a string. The text is ASD-STE100 Simplified Technical English. Decoration never hides a control or text.

A stall is the public page of a vendor or a developer. A stall and its open jobs are visible without an account only after the owner turns the stall on.

### Stage 6: new look, without 3D
Stage 6 starts after Stage 5 is complete.
1. The name, lantern logo, fonts and colors are on every page.
2. The header has "For vendors" and "For developers". A signed-in vendor and developer each see only the menu of their role.
3. No page shows "business" as a name for the role.
4. The job page and the job list show the steps as tickets. A step that is not done does not read as done. The current step is marked for screen readers.
5. All journeys of Stages 2 to 5 pass on phone and desktop.
6. Lighthouse mobile scores are 90 or higher for performance and accessibility on main pages.

### Stage 7: public stalls
1. A vendor adds a trade, story, menu, address and opening hours. A developer adds a trade, offer and start price.
2. A stall is off until its owner turns it on. When it is off, no other person can read it, proven by tests against the database.
3. Each public stall and open job has its own address, is made on the server, and has a title and description.
4. A visitor without an account can read public stalls and their open jobs, and nothing else.
5. The privacy page lists the new data and who can read it.

### Stage 8: logos and photos
1. A stall owner adds and removes one logo and at most 6 photos.
2. The server refuses other file types and files above the size limit, and removes location data from images.
3. Only the owner can change the images of a stall, proven by tests.
4. A member can report an image, and the owner of the site can remove it.
5. Deleting a stall or an account deletes its images.

### Stage 9: the market in 3D
1. The homepage shows a still picture of each stall before any 3D loads.
2. 3D loads only on a device that can run it, and only for the stall in front.
3. Without 3D, every action on the page still works.
4. "Reduce motion" and a "Stop motion" button stop all movement.
5. Lighthouse mobile scores stay 90 or higher for performance and accessibility.

### Stage 10: send a job to one developer
1. A vendor sends a job from the stall of a developer.
2. Only that developer can accept or refuse it.
3. Only the two parties can read it, proven by tests.
4. An accepted job follows the states of Stage 4.
5. Sending jobs is rate limited.

### Stage 11: pilot in one neighbourhood
1. The owner of the site can see how many jobs got a developer and how many are complete, without personal data.
2. At least 10 developers and 10 vendors have a public stall.
3. The owner decides about the next version from these numbers.

**Not in version 2:** payments on the site, identity checks, chat, mobile apps, automated matching, other languages. Payment protection and identity checks need their own vision before the site grows large.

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
  07-stalls/
src/shared/
app/                    routes only, no business logic
tests/
```

## Guardrails
- No code comments, enforced by lint.
- Changes reach `main` only through pull requests.
- Only you change guardrail files.
