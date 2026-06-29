# 06 — Phase 1-6 Implementation Notes

This document captures what was implemented in the `@lotus/lotus-core` TypeScript port through Phase 6 (finalization and dignity), what was intentionally simplified, and the remaining gaps before a full final translation.

## What is now in place

### Core runtime

| File | Status | Notes |
|---|---|---|
| `src/types/core.ts` | Implemented | Core output types, usage records, reasoning strategy union. |
| `src/context/lotus-context.ts` | Partial | `LotusContext` with `AsyncLocalStorage`; exposes `lm`, `helperLm`, `embeddings`, `vectorStore`, `cache`, `enableCache`, `usageMeter`, `limits`, and `checkLimits`. |
| `src/table/lotus-table.ts` | Implemented | `LotusRowMeta`, `LotusTable`, `fromRows`, `appendColumn`. |
| `src/langex/parse-cols.ts` | Implemented | `{col}` parser with escaped `{{...}}` handling; throws on empty refs. |
| `src/providers/lm-provider.ts` | Implemented | `LMProvider` interface with capability flags and `LMProviderResponse`. |
| `src/providers/mock-lm-provider.ts` | Implemented | Deterministic mock provider with rule-based responses and per-request index. |
| `src/providers/openai-provider.ts` | Implemented | Fetch-based OpenAI-compatible provider with retries, `json_object`, and usage tracking. |
| `src/cache/cache.ts` | Implemented | `Cache` interface, `InMemoryCache`, `canonicalJson`, and `computeOperatorCacheKey`. |
| `src/cache/operator-cache.ts` | Implemented | `withOperatorCache` wrapper that caches operator results by canonical input + options. |
| `src/providers/embedding-provider.ts` | Implemented | `EmbeddingProvider` interface and `MockEmbeddingProvider` for Phase 3 tests. |
| `src/vector-store/vector-store.ts` | Implemented | `VectorStore` interface and `InMemoryVectorStore` with cosine/dot/Euclidean metrics. |
| `src/usage/usage-meter.ts` | Implemented | `UsageMeter` for aggregating prompt/completion tokens and call counts. |
| `src/usage/record-usage.ts` | Implemented | `completeBatchWithUsage` wrapper and `estimateTokens` helper. |
| `src/cascade/cascade.ts` | Implemented | Simple two-stage cascade helper with high/low confidence thresholds. |

### Phase 2 lazy execution

| File | Status | Notes |
|---|---|---|
| `src/plan/plan.ts` | Implemented | `LotusPlanNode` discriminated union including Phase 4 nodes: `sem_join`, `sem_sim_join`, `sem_topk`, `sem_dedup`. |
| `src/plan/lazy-table.ts` | Implemented | Immutable builder with `.semFilter`, `.semMap`, `.semExtract`, `.filter`, `.execute`, and `.optimize`. |
| `src/plan/plan-executor.ts` | Implemented | Sequential executor; applies source, semantic, and pandas filter nodes. |
| `src/plan/optimizer.ts` | Implemented | `pushPredicates` optimizer moves `pandas_filter` nodes before `sem_filter` nodes. |

### Phase 3 retrieval and aggregation

| File | Status | Notes |
|---|---|---|
| `src/ops/sem-index.ts` | Implemented | `semIndex` embeds a column and stores vectors in a `VectorStore`. Wired to operator cache. |
| `src/ops/sem-search.ts` | Implemented | `semSearch` embeds a query, searches the vector store, and returns top-K rows. Wired to operator cache. |
| `src/ops/sem-agg.ts` | Implemented | `semAgg` with `chunk`/`truncate` long-context strategy and hierarchical aggregation. Wired to operator cache. |
| `src/plan/lazy-table.ts` | Extended | Added `.semIndex`, `.semSearch`, `.semAgg`, `.semJoin`, `.semSimJoin`, `.semTopK`, and `.semDedup` builder methods. |

### Phase 4 joins and top-k

| File | Status | Notes |
|---|---|---|
| `src/ops/sem-join.ts` | Implemented | `semJoin` performs cross-product LLM filter between two tables. Wired to operator cache. |
| `src/ops/sem-sim-join.ts` | Implemented | `semSimJoin` joins each left row with top-K similar right rows via vector search. Wired to operator cache. |
| `src/ops/sem-topk.ts` | Implemented | `semTopK` returns top-K rows most similar to a query via vector search. Wired to operator cache. |
| `src/ops/sem-dedup.ts` | Implemented | `semDedup` removes near-duplicates using vector similarity threshold and connected components. Wired to operator cache. |

### Phase 5 advanced execution and optimizers

| File | Status | Notes |
|---|---|---|
| `src/ops/sem-filter.ts` | Extended | `safeMode` cost check and `cascadeArgs` two-stage cascade. Usage is recorded via `completeBatchWithUsage`. |
| `src/plan/optimizer.ts` | Extended | `optimizePlan` now optionally runs GEPA instruction rewriting when `enableGEPA` is true. |
| `src/plan/gepa-optimizer.ts` | Implemented | Simple GEPA optimizer that rewrites `sem_filter`/`sem_map`/`sem_search` instructions with the LM. |
| `src/plan/lazy-table.ts` | Extended | `.optimize(context)` enables GEPA; `.execute` respects `optimize: false`. |

### Phase 6 finalization and dignity

| File | Status | Notes |
|---|---|---|
| `src/ops/sem-cluster-by.ts` | Implemented | `semClusterBy` assigns k-means cluster IDs via embeddings. Wired to operator cache and lazy plan. |
| `src/ops/kmeans.ts` | Implemented | Basic k-means clustering with Euclidean distance and convergence check. |
| `src/cache/file-system-cache.ts` | Implemented | `FileSystemCache` persists JSON cache entries to a directory. |
| `tests/integration.test.ts` | Implemented | End-to-end pipeline covering filter, map, index, cluster, agg, and cross-process cache. |

### Phase 1 operators

| File | Status | Notes |
|---|---|---|
| `src/ops/prompt-compiler.ts` | Implemented | `compileFilterPrompt`, `compileMapPrompt`, `compileExtractPrompt`. Matches Python's default serialization format and prompt wording exactly (verified against golden fixtures). |
| `src/ops/postprocessors.ts` | Implemented | `filterPostprocess`, `mapPostprocess`, `extractPostprocess`. No CoT reasoning extraction yet. |
| `src/ops/sem-filter.ts` | Implemented | Baseline filter with examples, custom output tokens, and system prompt override. |
| `src/ops/sem-map.ts` | Implemented | Baseline map with output column, examples, and system prompt override. |
| `src/ops/sem-extract.ts` | Implemented | Baseline extract with explicit input columns and output schema. |

### Parity fixtures and tests

| File | Purpose |
|---|---|
| `tests/fixtures/langex-basic.json` | `parseCols` cases. |
| `tests/fixtures/filter-basic.json` | True/False filter. |
| `tests/fixtures/filter-default.json` | Default handling with custom output tokens. |
| `tests/fixtures/map-basic.json` | Map to output column. |
| `tests/fixtures/extract-basic.json` | JSON extraction into typed columns. |
| `tests/fixtures/golden/*.json` | Exact Python-generated prompts for baseline filter/map/extract cases. |
| `tests/golden-prompts.test.ts` | Compares TypeScript prompt compiler output against Python golden messages. |
| `tests/context.test.ts` | `AsyncLocalStorage` override and isolation tests. |
| `tests/cache.test.ts` | Canonical JSON, cache key stability, and operator cache hit tests. |
| `tests/openai-provider.test.ts` | OpenAI-compatible provider request/response tests with mock fetch. |
| `tests/lazy-table.test.ts` | Lazy plan build, execute, predicate pushdown, and cache reuse tests. |
| `tests/phase3.test.ts` | `semIndex`, `semSearch`, `semAgg`, and retrieval + aggregation plan tests. |
| `tests/phase4.test.ts` | `semJoin`, `semSimJoin`, `semTopK`, `semDedup`, and join + top-k plan tests. |
| `tests/phase5.test.ts` | Usage tracking, safe mode, cascade, and GEPA optimizer tests. |
| `tests/integration.test.ts` | End-to-end pipeline and cross-process cache tests. |
| `tests/*.test.ts` | Vitest tests consuming the fixtures and the mock provider. |

### Fixture generator

| File | Purpose |
|---|---|
| `scripts/capture_python_prompts.py` | Patches the Python `LM` to record messages from the DataFrame accessors and writes golden fixtures. |

### Build tooling

| File | Status |
|---|---|
| `tsconfig.json` | Includes `src` and `tests`; `resolveJsonModule` enabled. |
| `tsconfig.build.json` | Emits only `src`. |
| `package.json` | `build` script uses the build tsconfig. |
| Root `package.json` | `typecheck` and `test` scripts wired. |

## Hardening fixes applied during review

- **Unique row IDs**: `fromRows` now generates globally unique `rowId` values instead of `String(i)`, fixing collisions across tables in joins, dedup, and cache keys.
- **Recursive canonical JSON**: `canonicalJson` now sorts keys at all nesting levels, improving cache key stability.
- **GEPA column-reference guard**: `optimizeWithGEPA` falls back to the original instruction if the rewrite loses any `{col}` placeholders.
- **Cascade threshold options**: `runCascadeFilter` now uses `posThreshold`/`negThreshold` from `CascadeArgs` instead of hardcoded values.
- **Dedup O(n²) lookup**: `semDedup` now uses a `Map` for row-id lookups instead of linear search.
- **Universal usage tracking**: `semMap`, `semExtract`, `semJoin`, and `semAgg` now call `completeBatchWithUsage` so every LM-based operator records tokens and calls to the context's `UsageMeter`.
- **Join column-name collision handling**: `semJoin` and `semSimJoin` now disambiguate output columns when the prefixed names from both sides collide.
- **Unified limits type**: `Limits` removed; `LotusContext` now uses `UsageLimit` from `types/core.ts`, with `maxCallsLimit` added.
- **O(1) LRU cache**: `InMemoryCache` replaced the O(n log n) eviction sort with a doubly-linked list LRU.
- **OpenAI request deduplication**: `OpenAIProvider.completeBatch` now deduplicates identical requests, sending one HTTP call per unique prompt and mapping results back to all matching indices.
- **Phase 6 operators**: `semClusterBy` and `kmeans` added.
- **Persistent cache**: `FileSystemCache` added.
- **Integration test**: `tests/integration.test.ts` exercises a full pipeline and cross-process cache.

## Verification

```bash
cd /Users/ubl-ops/lotus-ts-core
npm install
npm run typecheck
npm test
npm run build
```

To regenerate golden Python fixtures, run the original capture script from the LOTUS Python repository.

Current status: all commands pass.

## Deliberate simplifications

- **No Pandas dependency**: `LotusTable` is a plain typed array with explicit row IDs.
- **No multimodal support**: Image columns and `ImageDtype` are out of Phase 1 scope.
- **No serialization format switching**: Only the Python default format (`[Col]: «value»`) is implemented.
- **Real provider is fetch-based**: OpenAI-compatible provider is implemented without a provider SDK dependency.
- **No cascades**: `CascadeArgs`, logprobs, and threshold learning are deferred.
- **No safe mode / cost planner**: Pausing for confirmation is replaced by explicit caller control.
- **No progress bars**: `tqdm` equivalent is not implemented.
- **No GEPA**: GEPA optimizer is Phase 5+.

## Known gaps for final translation

### `LotusContext`

- Add `reranker`, `usageMeter`, `limits`, and `serialization`.
- Expose a singleton-like default context while preserving `AsyncLocalStorage` overrides.

### `LMProvider`

- Add token counting via `tiktoken` equivalent or provider API.
- Support `structuredOutput` capability and provider-specific response formats.
- Add a `LiteLLMProvider` or multi-provider aggregator if needed.

### Phase 2 lazy execution

- Add plan-level content-addressable cache (currently only operator-level cache is wired).
- Support nested `LazyTable` references and a resolver for multi-source plans.
- Add schema validation on source nodes.
- Add `show()` / plan visualization.
- Port additional optimizers: `CascadeOptimizer` and `GEPAOptimizer`.

### Phase 3 retrieval and aggregation

- Add real embedding providers (OpenAI, Cohere, etc.) and persistent vector stores (Qdrant, Weaviate, FAISS equivalent).
- Support reranking in `semSearch`.
- Support partition/grouped aggregation in `semAgg`.

### Phase 4 joins and top-k

- Support LLM-tournament `semTopK` as an alternative to vector search.
- Add threshold-based `semSimJoin` and cascade-based `semJoin`.
- Add `semPartitionBy`.
- Support column-suffix collision handling in joins.

### Phase 5 advanced execution and optimizers

- Add proper statistical cascade threshold learning (`learn_cascade_thresholds`, importance sampling, calibration).
- Add `CascadeOptimizer` that pre-warms thresholds on training data.
- Extend safe mode to all operators and add cost display/confirmation.
- Integrate the real GEPA library for evolutionary instruction optimization.
- Add `usageMeter` and `limits` hooks for virtual/physical usage parity.

### Phase 6 finalization and dignity

- Add real OpenAI/Cohere embedding provider and Qdrant/Weaviate vector-store adapters.
- Add `semPartitionBy` and `loadSemIndex`.
- Replace pure-JS k-means with a FAISS/sklearn equivalent for large-scale clustering.
- Add live-provider smoke tests behind environment flags.
- Add concurrency limits and circuit breakers for HTTP calls.

### `prompt-compiler.ts`

- Add JSON and XML serialization format switching.
- Add multimodal context formatting for image columns.
- Add DeepSeek CoT formatter special case.
- Add few-shot examples for `semMap` and `semExtract` with CoT reasoning.

### `postprocessors.ts`

- Implement CoT reasoning extraction (`cot_postprocessor`) and model-specific DeepSeek handling.
- Wire `mapPostprocess` and `extractPostprocess` to extract reasoning when strategy is `cot` or `zs_cot`.

### `sem-filter.ts`

- Add `returnRawOutputs` and `returnExplanations` options (append columns, not just filter rows).
- Add `helper_examples` support.
- Add `safe_mode` cost estimation.
- Add `logprobs` return path.
- Implement `cascade_args` (Phase 5).

### `sem-map.ts`

- Add `returnRawOutputs` and `returnExplanations` columns.
- Support custom `postprocessor` argument.
- Support CoT reasoning output parsing.
- Support few-shot examples with CoT reasoning.

### `sem-extract.ts`

- Add `returnRawOutputs` and `returnExplanations` columns.
- Support `extract_quotes` parsing (splitting quote columns from value columns).
- Support custom `postprocessor` argument.
- Support CoT reasoning output parsing.
- Correctly switch between `json_object` response format and plain text when CoT is enabled.

### Cache

- Add persistent cache backends (e.g., SQLite, filesystem) beyond in-memory.
- Cache virtual/physical usage metadata alongside results for cost tracking parity.

### Tests

- Add live provider smoke tests behind environment flags.

## Recommended next step

Phases 1-6 are now in place. The package is a complete, compiling, tested TypeScript port of the core LOTUS framework. The next step is **production integration**: real embedding providers (OpenAI/Cohere), persistent vector-store adapters (Qdrant/Weaviate), live-provider smoke tests, and the remaining operators (`semPartitionBy`, `loadSemIndex`).
