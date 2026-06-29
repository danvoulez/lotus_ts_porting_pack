# @lotus/lotus-core

A TypeScript port of the core [LOTUS](https://github.com/TsinghuaDatabaseGroup/LOTUS) semantic data framework. It lets you express data operations in natural language and execute them against LLMs, embedding models, and vector stores.

## Status

This package is a **complete, compiling skeleton** of the LOTUS core. Phases 0–6 of the porting plan are implemented:

- **Phase 0**: Read-only extraction and golden fixtures
- **Phase 1**: Core operators (`semFilter`, `semMap`, `semExtract`)
- **Phase 2**: Lazy execution, planning, and predicate pushdown
- **Phase 3**: Retrieval, aggregation, and clustering (`semIndex`, `semSearch`, `semAgg`, `semClusterBy`)
- **Phase 4**: Expensive operators (`semJoin`, `semSimJoin`, `semTopK`, `semDedup`)
- **Phase 5**: Cascades, usage tracking, safe mode, and GEPA optimizer
- **Phase 6**: Finalization, persistent cache, and integration tests

## Install

```bash
npm install @lotus/lotus-core
```

## Quick start

```typescript
import { LotusContext, MockLMProvider, fromRows, semFilter } from "@lotus/lotus-core"

const ctx = new LotusContext({ lm: new MockLMProvider() })
const table = fromRows([
  { title: "Fix typo" },
  { title: "Refactor auth" },
])

const result = await semFilter(table, "The {title} is small", { context: ctx })
console.log(result.rows)
```

## Development

```bash
npm install
npm run typecheck
npm test
npm run build
```

## Project layout

| Directory | Contents |
|---|---|
| `src` | Source code (operators, providers, cache, plan, etc.) |
| `tests` | Vitest test suites |
| `docs` | Port plan, implementation notes, and risk register |

## Documentation

- `docs/03_operator_port_order.md` — port phases and operator inventory
- `docs/06_phase1_implementation_notes.md` — detailed implementation notes for Phases 1–6

## License

MIT — see [LICENSE](./LICENSE).
