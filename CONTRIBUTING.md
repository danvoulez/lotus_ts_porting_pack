# Contributing to @lotus/lotus-core

This is a port of the LOTUS Python framework. Contributions should preserve parity with the Python reference unless a deliberate simplification is documented.

## Development workflow

1. Install dependencies: `npm install`
2. Make changes in `src/`
3. Add or update tests in `tests/`
4. Run `npm run typecheck` and `npm test`
5. Run `npm run build` to ensure the build config is clean

## Code conventions

- TypeScript with strict mode enabled.
- Prefer `Promise` / `async-await` over callbacks.
- Operator results are immutable `LotusTable` objects.
- All LM calls go through `completeBatchWithUsage` so usage is tracked.
- New operators must be wired to the operator cache and the lazy plan executor.

## Testing

- Use `MockLMProvider` and `MockEmbeddingProvider` for deterministic tests.
- Add golden-prompt fixtures for any new operator that changes prompt wording.
- Keep tests fast; avoid real network calls in the default suite.
