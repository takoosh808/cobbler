# architecture

- `app/`: routes only.
- `src/features/NN-name/`: one folder per feature, public surface in `index.ts`.
- `src/shared/`: cross-feature code.
- `context/`: one file per feature folder, same name.
- `tooling/eslint/`: local lint rules.
- `tests/`: Vitest.
