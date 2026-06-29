# Changelog

## 0.1.0 — 2025-06-29

### Added

- TypeScript port of LOTUS core operators: `semFilter`, `semMap`, `semExtract`, `semIndex`, `semSearch`, `semAgg`, `semClusterBy`, `semJoin`, `semSimJoin`, `semTopK`, `semDedup`.
- Lazy execution engine with `LotusPlan`, `LazyTable`, plan executor, and predicate pushdown optimizer.
- OpenAI-compatible `LMProvider` with request deduplication and retry logic.
- Deterministic `MockLMProvider` for tests.
- `EmbeddingProvider` interface and `MockEmbeddingProvider`.
- `VectorStore` interface and `InMemoryVectorStore` with cosine/dot/Euclidean metrics.
- Deterministic operator cache with canonical JSON hashing and `InMemoryCache` / `FileSystemCache` backends.
- Usage tracking via `UsageMeter` and `UsageLimit` integration in `LotusContext`.
- Safe mode cost estimation and two-stage cascade helper.
- Simple GEPA instruction optimizer.
- Join column-name collision handling.
- End-to-end integration test suite.

### Notes

- This release is a skeleton intended for production integration. Real embedding providers (OpenAI, Cohere) and persistent vector stores (Qdrant, Weaviate) are the next planned additions.
