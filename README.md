# Cobbler

Cobbler connects small businesses that have a real problem with developers who want experience. It works like a bug bounty for everyday business pain points, with small rewards.

## Who it is for
- **Small businesses** that need something fixed or built and cannot justify hiring for it.
- **Developers and small creators** who want real work they can point to.

## How it works
1. A business posts a problem, a reward and a "done when" statement.
2. Developers browse open problems and apply.
3. The business picks one.
4. The developer submits the work.
5. The business accepts it or asks for changes.
6. Payment happens off the site. Both sides confirm it, and the job appears on the developer's profile.

Not in the first version: built-in payments, chat, mobile apps and automated matching.

## Status
Early development. The steps above are the plan, not yet a working product.

| Stage | Goal |
|---|---|
| 1 | Foundation and guardrails |
| 2 | Accounts and profiles |
| 3 | Problems and applications |
| 4 | Delivery and reputation |
| 5 | Hardening and launch |

## How it is built
TypeScript and React, with strict types and numbered feature folders so the code explains itself.

A team of agents (frontend, backend, design, verification and review) works in a loop: create, verify, test, fix, ship. A stage ships only when every acceptance criterion passes. The review agent starts with fresh context and looks for holes in completeness, security and performance.

Code has no comments. Changes reach `main` through pull requests.


## Read next
[VISION.md](VISION.md) holds the acceptance criteria. [context/architecture.md](context/architecture.md) maps the code.

## Run it
```
npm ci
npm run dev
npm run lint
npm run typecheck
npm test
npm run build
```
