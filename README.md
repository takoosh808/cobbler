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

## Status
Development is at an early stage. The steps above are the plan. They are not yet a product that works.

| Stage | Goal |
|---|---|
| 1 | Foundation and guardrails |
| 2 | Accounts and profiles |
| 3 | Problems and applications |
| 4 | Delivery and reputation |
| 5 | Security, quality and launch |

## How we build it
We use TypeScript and React, with strict types. Numbered feature folders make the code clear without comments.

A team of agents works in a loop: create, verify, test, fix, ship. The agents are frontend, backend, design, verification and review. We ship a stage only when it passes every acceptance criterion. The review agent starts with no earlier context. It looks for gaps in completeness, security and performance.

Code has no comments. Changes go to `main` through pull requests.


## Read next
[VISION.md](VISION.md) contains the acceptance criteria. [context/architecture.md](context/architecture.md) shows the layout of the code.

## Run it
```
npm ci
npm run dev
npm run lint
npm run typecheck
npm test
npm run build
```
