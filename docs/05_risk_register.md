# 05 — Risk Register

| Risk | Severity | Why | Mitigation |
|---|---:|---|---|
| Pandas semantic drift | High | Python operators rely on index, groupby, merge, attrs, and row iteration | Build `LotusTable`; use explicit row IDs and metadata |
| Hidden sync/async mismatch | High | Python blocks; Node must await network I/O | All ops async; no sync-looking LM calls |
| Cache incompatibility | High | Python uses pickle and DataFrame JSON in different places | Canonical JSON/Arrow hash; never mimic pickle |
| Provider capability drift | High | Cascades/logprobs/structured output vary | Provider capability flags and graceful errors |
| Cost explosion in joins | High | `sem_join` can become cartesian LM calls | Dry-run cost planner and hard budget limits |
| Bad row identity in vector ops | High | Search/sim-join correctness depends on stable IDs | Explicit `rowId` and index metadata |
| Premature cascades | High | Statistical correctness is easy to fake | Baseline parity first; cascade parity fixtures later |
| Browser support too early | Medium | Native/vector/tokenizer deps will fracture design | Node-first; browser plugin later |
| Over-porting peripheral features | Medium | File/web connectors distract from core operators | Plugin boundary; defer |
| API nostalgia | Medium | `df.sem_filter` is elegant but TS-hostile | Wrapper first, adapters later |

## Decision: what not to port first

Do not port these in the first milestone:

- FAISS local vector store
- GEPA optimizer
- cascades
- full `sem_join`
- file extractors
- web search
- multimodal dtype extensions
- Pandas-style monkey-patched accessors
