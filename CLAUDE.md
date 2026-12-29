# Cobbler

`VISION.md` holds the goal, the stages and their acceptance criteria. Read it first.

## Loop
1. Create: build one stage.
2. Verify: the verification agent checks every criterion and records evidence.
3. Test: run `node scripts/check-files.mjs`, `node scripts/check-context.mjs` and `node --test scripts/tests/*.mjs` (no install needed), then `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build`.
4. Review: the review agent starts fresh and attacks the result.
5. Fix, then repeat from 2 until 10/10.
6. Ship: open a pull request. The owner merges.

10/10 means every criterion passes with evidence and there is no open blocker or major finding. If the same criterion fails three rounds in a row, stop and ask the owner.

## Rules for every agent
- No code comments, and no justification written as comments.
- Never push to `main`. Changes reach `main` only through pull requests.
- Never merge a pull request.
- Never edit guardrail files: `.github/`, `scripts/`, `tooling/`, `.claude/`, `CLAUDE.md`, `VISION.md`, lint, TypeScript, package and build configuration. If a change is needed, ask the owner.
- Never change repository settings, rulesets or secrets.

## Layout
Code is indexed by `src/features/NN-name`, each described in `context/NN-name.md`. Shared code is in `src/shared`, described in `context/shared.md`. `app/` holds routes only.

## Agents
Frontend, backend, design, verification and review, in `.claude/agents/`, all with the same tools.
