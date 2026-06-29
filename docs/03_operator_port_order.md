# 03 — Operator Port Order

## Phase 0 — Read-only extraction from Python

- Freeze Python examples as fixtures.
- Capture prompt templates and postprocessor behavior.
- Create mocked LM outputs for deterministic tests.

## Phase 1 — Minimal faithful core

- `types` — Port core output types: LMOutput, SemanticMapOutput, SemanticFilterOutput, SemanticExtractOutput, UsageLimit, ReasoningStrategy.
- `langex` — Port column placeholder parsing and input serialization.
- `context` — Implement LotusContext, AsyncLocalStorage overrides, settings validation.
- `table` — Implement LotusTable with explicit row IDs and metadata.
- `lm-provider` — Implement LMProvider interface and deterministic mock provider.
- `prompt-compiler` — Port task instruction templates for filter/map/extract.
- `postprocessors` — Port map/filter/extract postprocessors.
- `sem-filter` — Port baseline filter with examples, explanations, raw outputs; no cascade.
- `sem-map` — Port baseline map with examples, explanations, raw outputs.
- `sem-extract` — Port baseline extract; prefer schema-first API.
- `cache` — Add deterministic operator cache using canonical JSON.

## Phase 2 — Lazy execution and planning

- `LotusPlan` discriminated union.
- `LazyTable` / builder.
- Plan executor.
- Cache keys based on source hash + node hash.
- Predicate pushdown optimizer.

## Phase 3 — Retrieval and aggregation

- Embedding provider interface.
- VectorStore interface.
- Qdrant/Weaviate adapters.
- `semIndex`, `loadSemIndex`, `semSearch`.
- `semAgg` with token counting and chunk strategy.

## Phase 4 — Expensive semantic operators

- `semTopK` with compare cache.
- Cost planner for join/top-k.
- Naive `semJoin` behind explicit budget guard.
- `semSimJoin`.

## Phase 5 — Cascades and optimizers

- Filter cascade only after provider logprob contract is stable.
- Join cascade only after retrieval and stats parity.
- GEPA optimizer after evaluator interface exists.

## Operator accessor inventory from Python

### `lotus/sem_ops/load_sem_index.py` — `LoadSemIndexDataframe`
- call signature: `__call__(self, col_name: str, index_dir: str)`

### `lotus/sem_ops/sem_agg.py` — `SemAggDataframe`
- call signature: `__call__(self, user_instruction: str, all_cols: bool=False, suffix: str='_output', group_by: list[str] | None=None, safe_mode: bool=False, progress_bar_desc: str='Aggregating', long_context_strategy: LongContextStrategy | None=LongContextStrategy.CHUNK, split_fields_into_cols: bool=True, response_format: type[BaseModel] | dict | None=None)`

### `lotus/sem_ops/sem_cluster_by.py` — `SemClusterByDataframe`
- call signature: `__call__(self, col_name: str, ncentroids: int, return_scores: bool=False, return_centroids: bool=False, niter: int=20, verbose: bool=False)`

### `lotus/sem_ops/sem_dedup.py` — `SemDedupByDataframe`
- call signature: `__call__(self, col_name: str, threshold: float)`

### `lotus/sem_ops/sem_extract.py` — `SemExtractDataFrame`
- call signature: `__call__(self, input_cols: list[str], output_cols: dict[str, str | None], extract_quotes: bool=False, postprocessor: Callable[[list[str], lotus.models.LM, bool], SemanticExtractPostprocessOutput]=extract_postprocess, return_raw_outputs: bool=False, safe_mode: bool=False, progress_bar_desc: str='Extracting', return_explanations: bool=False, strategy: ReasoningStrategy | None=None)`

### `lotus/sem_ops/sem_filter.py` — `SemFilterDataframe`
- call signature: `__call__(self, user_instruction: str, return_raw_outputs: bool=False, return_explanations: bool=False, return_all: bool=False, default: bool=True, suffix: str='_filter', examples: pd.DataFrame | None=None, helper_examples: pd.DataFrame | None=None, strategy: ReasoningStrategy | None=None, cascade_args: CascadeArgs | None=None, return_stats: bool=False, safe_mode: bool=False, progress_bar_desc: str='Filtering', additional_cot_instructions: str='', system_prompt: str | None=None, output_tokens: tuple[str, str]=('True', 'False'), **model_kwargs: Any)`

### `lotus/sem_ops/sem_index.py` — `SemIndexDataframe`
- call signature: `__call__(self, col_name: str, index_dir: str)`

### `lotus/sem_ops/sem_join.py` — `SemJoinDataframe`
- call signature: `__call__(self, other: pd.DataFrame | pd.Series, join_instruction: str, return_explanations: bool=False, how: str='inner', suffix: str='_join', examples: pd.DataFrame | None=None, strategy: ReasoningStrategy | None=None, default: bool=True, cascade_args: CascadeArgs | None=None, return_stats: bool=False, safe_mode: bool=False, progress_bar_desc: str='Join comparisons')`

### `lotus/sem_ops/sem_map.py` — `SemMapDataframe`
- call signature: `__call__(self, user_instruction: str, system_prompt: str | None=None, postprocessor: Callable[[list[str], lotus.models.LM, bool], SemanticMapPostprocessOutput]=map_postprocess, return_explanations: bool=False, return_raw_outputs: bool=False, suffix: str='_map', examples: pd.DataFrame | None=None, strategy: ReasoningStrategy | None=None, safe_mode: bool=False, progress_bar_desc: str='Mapping', **model_kwargs: Any)`

### `lotus/sem_ops/sem_partition_by.py` — `SemPartitionByDataframe`
- call signature: `__call__(self, partition_fn: Callable[[pd.DataFrame], list[int]])`

### `lotus/sem_ops/sem_search.py` — `SemSearchDataframe`
- call signature: `__call__(self, col_name: str, query: str, K: int | None=None, n_rerank: int | None=None, return_scores: bool=False, suffix: str='_sim_score')`

### `lotus/sem_ops/sem_sim_join.py` — `SemSimJoinDataframe`
- call signature: `__call__(self, other: pd.DataFrame, left_on: str, right_on: str, K: int, lsuffix: str='', rsuffix: str='', score_suffix: str='', keep_index: bool=False)`

### `lotus/sem_ops/sem_topk.py` — `HeapDoc`

### `lotus/sem_ops/sem_topk.py` — `SemTopKDataframe`
- call signature: `__call__(self, user_instruction: str, K: int, method: str='quick', strategy: ReasoningStrategy | None=None, group_by: list[str] | None=None, cascade_threshold: float | None=None, return_stats: bool=False, safe_mode: bool=False, return_explanations: bool=False)`

