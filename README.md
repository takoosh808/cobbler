# Cobbler

Cobbler connects small businesses that have a real problem with developers who want experience. It is like a bug bounty for usual business problems, with small rewards.

## Who it is for
- **Small businesses** that need a fix or a new item, but cannot justify the cost of an employee for it.
- **Developers and small creators** who want real work that they can show.

## How it works
1. A business posts a problem, a reward and a "done when" statement.
2. Developers browse open problems and apply.
3. The business picks one developer.
4. The developer submits the work.
5. The business accepts the work or asks for changes.
6. The business pays outside the site. The business and the developer confirm the payment. Then the developer's profile shows the job.

The first version does not have built-in payments, chat, mobile apps or automatic matching.

## Project plan
Start with the [current handoff](context/current.md) for outstanding work. [VISION.md](VISION.md#stages-and-acceptance-criteria) defines the acceptance criteria for each stage.

| Stage | Goal |
|---|---|
| 1 | Foundation and guardrails |
| 2 | Accounts and profiles |
| 3 | Problems and applications |
| 4 | Delivery and reputation |
| 5 | Security, quality and launch |
| 6 | Site design, accessibility and role menus |
| 7 | Public pages and open job listings |
| 8 | Logos and photos |
| 9 | Work tickets and approved professors |
| 10 | Directories with profile cards |
| 11 | Send a job to one developer |
| 12 | Pilot in one neighborhood |

## How we build it
We use TypeScript and React, with strict types. Numbered feature folders make the code clear without comments.

A team of agents works in a loop: create, verify, test, fix, ship. The agents are frontend, backend, design, verification and review. We ship a stage only when it passes every acceptance criterion. The review agent starts with no earlier context. It looks for gaps in completeness, security and performance.

Code has no comments. Changes go to `main` through pull requests.


## Read next
[VISION.md](VISION.md) contains the acceptance criteria. [context/architecture.md](context/architecture.md) shows the layout of the code.

## Set it up
You need Node.js 22.13 or later in version 22, or version 24 or later. You also need Docker for the local database.

```
npm ci
npm run db:start
cp .env.example .env.local
```

Put the local API URL and publishable key in `.env.local`. `npx supabase status` shows them. Set `TURNSTILE_SITE_KEY` to the Cloudflare test key `1x00000000000000000000AA`. Then start the app.

```
npm run dev
```

## Check it
```
npm run lint
npm run typecheck
npm test
npm run build
npm run test:db
npx playwright install chromium
npm run test:e2e
```

`test:db` and `test:e2e` need the local stack and a connection to `challenges.cloudflare.com` for the security check. Port 3000 must be free for `test:e2e`. To stop the stack, run `npm run db:stop`.

To put the site on a server, follow "Hosted steps" in [context/shared.md](context/shared.md).
