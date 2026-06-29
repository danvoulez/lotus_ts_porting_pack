# 01 — Translation Matrix

This is the governing matrix for the port. It compares generic Python affordances, actual LOTUS dependencies, TypeScript/Node constraints, and the resulting translation decision.

| Area | Python characteristic | LOTUS repo characteristic | TypeScript characteristic | Translation decision |
|---|---|---|---|---|
| Package shape | `pyproject.toml`, import side effects, optional extras | `lotus-ai` package, Python `>=3.10,<3.13` | npm packages with ESM/CJS, package exports | Make a Node-first workspace; postpone browser/edge |
| API ergonomics | Pandas accessors can attach methods to `DataFrame` | 15 Pandas accessors registered for semantic ops/evals | No standard DataFrame or safe global accessor pattern | Use `lotus.fromRows(rows).semFilter(...)`; adapters later |
| Data table | Pandas gives index, attrs, groupby, merge, dtype handling | Operators rely on indexes, attrs, merge, groupby, row iteration | JS has arrays, Arrow, DuckDB, Arquero, Danfo, no dominant standard | Define `LotusTable` with explicit row IDs and metadata |
| Async model | Python hides blocking I/O behind normal calls | LM calls look synchronous | Node I/O should be explicit async | Every semantic op returns `Promise<LotusTable>` or typed result |
| Settings | Global state plus `contextvars` overlay | `lotus.settings.configure` and `settings.context` | Node has `AsyncLocalStorage` | Implement `LotusContext` + optional singleton |
| LM provider | LiteLLM normalizes providers | `LM` handles batching, cache, rate limits, stats, logprobs | Provider SDKs differ; Vercel AI/OpenAI/LiteLLM proxy options | Define `LMProvider` interface; OpenAI-compatible first |
| Embeddings | NumPy arrays and sentence-transformers | `RM` classes return `NDArray`; FAISS/search depend on it | Use `number[][]` or typed arrays; local embedding harder | Remote embedding provider first; typed arrays internally |
| Vector store | FAISS local, Qdrant/Weaviate optional | `FaissVS`, `QdrantVS`, `WeaviateVS` | Qdrant/Weaviate clients mature; FAISS Node awkward | Qdrant/Weaviate first; FAISS optional later |
| Caching | Decorators and pickle are convenient | LM cache, operator cache, LazyFrame cache use JSON/pickle/SQLite | Decorators less central; pickle impossible | Use explicit cache service; canonical JSON/Arrow hashing |
| Lazy execution | Pydantic models + Python callables | `LazyFrame` + node classes + optimizers | TS discriminated unions are excellent for IR | Make JSON `LotusPlan` central from early phase |
| Cascades | NumPy/statistical routines easy | Filter/join cascades depend on logprobs and calibration | Provider logprob support uneven | Phase 2/3 only; require provider capability flag |
| TopK/sort | Python algorithms over LM pairwise comparisons | naive/quicksort/heapsort + cascade | Algorithms portable | Port after map/filter/extract and cache |
| Joins | Pandas merge/cartesian pairing | `sem_join` is large and expensive | Async cost explosion risk | Add dry-run cost planner before actual join |
| Aggregation | Pandas groupby + token chunking | `sem_agg` has long-context strategies | Token counters/provider limits vary | Port after token counter abstraction exists |
| Serialization | Pickle can store arbitrary Python state | LazyFrame save/load uses pickle | TS must be portable | Save plans/results as canonical JSON/Arrow, not pickle |
| Tests | Pytest + real providers | Tests cover settings, LM defaults, AST, long context, extraction | Vitest/Jest; provider calls should be mocked | Build Python parity fixtures and mocked provider tests |
| Safety/cost | CLI countdown safe mode | `show_safe_mode` pauses before expensive ops | Server code cannot pause | Replace with cost plan + explicit caller confirmation |
| Multimodal | PIL/NumPy ecosystem | image dtype extension and multimodal examples | Node Buffers/URLs; browser separate | Server-only plugin boundary |
| File extraction | Python ecosystem is rich | llama-index, pymupdf, docx2txt, pptx | Node alternatives differ | Keep out of core port; plugin later |

## Translation law

The TypeScript port should preserve operator semantics, execution traceability, cost controls, and reproducibility. It should not preserve Pandas syntax when that syntax fights the target runtime.
