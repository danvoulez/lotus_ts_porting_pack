# 00 — Python Repo Inventory
## Package
- name: `lotus-ai`
- version: `1.2.2`
- requires-python: `>=3.10, <3.13`

## Runtime Dependencies
- `backoff>=2.2.1,<3.0.0`
- `faiss-cpu>=1.8.0.post1,<2.0.0`
- `litellm>=1.34.0`
- `numpy>=1.25.0,<2.0.0`
- `pandas>=2.0.0,<3.0.0`
- `sentence-transformers>=3.0.1,<4.0.0`
- `tiktoken>=0.7.0,<1.0.0`
- `tqdm>=4.66.4,<5.0.0`
- `pydantic>=2.11.7,<3.0.0`

## Optional Dependency Groups
- `docs`: `sphinx`, `sphinx_rtd_theme`
- `xml`: `lxml`
- `serpapi`: `google-search-results`
- `arxiv`: `arxiv`
- `pubmed`: `pymed`
- `file_extractor`: `llama-index==0.10.53`, `llama-index-readers-file`, `pymupdf`, `docx2txt`, `python-pptx`, `python-magic`
- `weaviate`: `weaviate-client`
- `qdrant`: `qdrant-client`
- `data_connectors`: `sqlalchemy`, `boto3`
- `web_search`: `requests`, `azure-cognitiveservices-search-websearch`, `tavily-python`
- `dev`: `ruff>=0.7.2`, `mypy>=1.13.0`, `pytest>=8.3.3`, `pre-commit>=4.0.1`
- `gepa`: `gepa>=0.1.1`

## Pandas Accessors
- `@pd.api.extensions.register_dataframe_accessor("llm_as_judge")` in `lotus/evals/llm_as_judge.py:118`
- `@pd.api.extensions.register_dataframe_accessor("pairwise_judge")` in `lotus/evals/pairwise_judge.py:27`
- `@pd.api.extensions.register_dataframe_accessor("load_sem_index")` in `lotus/sem_ops/load_sem_index.py:6`
- `@pd.api.extensions.register_dataframe_accessor("sem_agg")` in `lotus/sem_ops/sem_agg.py:238`
- `@pd.api.extensions.register_dataframe_accessor("sem_cluster_by")` in `lotus/sem_ops/sem_cluster_by.py:10`
- `@pd.api.extensions.register_dataframe_accessor("sem_dedup")` in `lotus/sem_ops/sem_dedup.py:10`
- `@pd.api.extensions.register_dataframe_accessor("sem_extract")` in `lotus/sem_ops/sem_extract.py:111`
- `@pd.api.extensions.register_dataframe_accessor("sem_filter")` in `lotus/sem_ops/sem_filter.py:238`
- `@pd.api.extensions.register_dataframe_accessor("sem_index")` in `lotus/sem_ops/sem_index.py:9`
- `@pd.api.extensions.register_dataframe_accessor("sem_join")` in `lotus/sem_ops/sem_join.py:623`
- `@pd.api.extensions.register_dataframe_accessor("sem_map")` in `lotus/sem_ops/sem_map.py:121`
- `@pd.api.extensions.register_dataframe_accessor("sem_partition_by")` in `lotus/sem_ops/sem_partition_by.py:8`
- `@pd.api.extensions.register_dataframe_accessor("sem_search")` in `lotus/sem_ops/sem_search.py:10`
- `@pd.api.extensions.register_dataframe_accessor("sem_sim_join")` in `lotus/sem_ops/sem_sim_join.py:12`
- `@pd.api.extensions.register_dataframe_accessor("sem_topk")` in `lotus/sem_ops/sem_topk.py:624`

## Core Modules

### `lotus/ast/__init__.py` — 61 LOC

### `lotus/ast/cache.py` — 92 LOC
- functions: `hash_dataframe`, `_hashable_value`, `hash_node`, `compute_cache_key`, `hash_result`

### `lotus/ast/lazyframe.py` — 934 LOC
- classes: `_LazyMethodProxy`, `LazyFrame`

### `lotus/ast/nodes.py` — 1142 LOC
- classes: `BaseNode`, `SourceNode`, `SemFilterNode`, `SemMapNode`, `SemExtractNode`, `SemAggNode`, `SemTopKNode`, `_JoinMixin`, `SemJoinNode`, `SemSimJoinNode`, `SemSearchNode`, `SemIndexNode`, `LoadSemIndexNode`, `SemClusterByNode`, `SemDedupNode`, `SemPartitionByNode`, `PandasFilterNode`, `PandasOpNode`, `LLMAsJudgeNode`, `PairwiseJudgeNode`, `ApplyFnNode`
- functions: `_no_resolver`, `_truncate`

### `lotus/ast/optimizer/__init__.py` — 17 LOC

### `lotus/ast/optimizer/base.py` — 41 LOC
- classes: `BaseOptimizer`

### `lotus/ast/optimizer/cascade.py` — 77 LOC
- classes: `CascadeOptimizer`

### `lotus/ast/optimizer/gepa_optimizer.py` — 763 LOC
- classes: `PathEntry`, `_OptTarget`, `GEPAOptimizer`
- functions: `_get_optimizable_params`

### `lotus/ast/optimizer/predicate_pushdown.py` — 88 LOC
- classes: `PredicatePushdownOptimizer`

### `lotus/ast/run.py` — 176 LOC
- classes: `LazyFrameRun`

### `lotus/cache.py` — 337 LOC
- classes: `CacheType`, `CacheConfig`, `Cache`, `CacheFactory`, `ThreadLocalConnection`, `SQLiteCache`, `InMemoryCache`, `PickleFileCache`
- functions: `require_cache_enabled`, `operator_cache`

### `lotus/models/__init__.py` — 18 LOC

### `lotus/models/colbertv2_rm.py` — 157 LOC
- classes: `ColBERTv2RM`

### `lotus/models/cross_encoder_reranker.py` — 60 LOC
- classes: `CrossEncoderReranker`

### `lotus/models/litellm_rm.py` — 72 LOC
- classes: `LiteLLMRM`

### `lotus/models/lm.py` — 656 LOC
- classes: `LM`

### `lotus/models/reranker.py` — 25 LOC
- classes: `Reranker`

### `lotus/models/rm.py` — 86 LOC
- classes: `RM`

### `lotus/models/sentence_transformers_rm.py` — 77 LOC
- classes: `SentenceTransformersRM`

### `lotus/nl_expression.py` — 30 LOC
- functions: `parse_cols`, `nle2str`

### `lotus/sem_ops/__init__.py` — 16 LOC

### `lotus/sem_ops/cascade_utils.py` — 150 LOC
- functions: `importance_sampling`, `calibrate_llm_logprobs`, `learn_cascade_thresholds`, `calibrate_sem_sim_join`

### `lotus/sem_ops/load_sem_index.py` — 52 LOC
- classes: `LoadSemIndexDataframe`
- decorators: `pd.api.extensions.register_dataframe_accessor('load_sem_index')`

### `lotus/sem_ops/postprocessors.py` — 222 LOC
- functions: `cot_postprocessor`, `deepseek_cot_postprocessor`, `get_cot_postprocessor`, `map_postprocess`, `extract_postprocess`, `filter_postprocess`

### `lotus/sem_ops/sem_agg.py` — 487 LOC
- classes: `SemAggDataframe`
- functions: `_get_leaf_instruction_template`, `_get_node_instruction_template`, `sem_agg`
- decorators: `pd.api.extensions.register_dataframe_accessor('sem_agg')`, `operator_cache`

### `lotus/sem_ops/sem_cluster_by.py` — 87 LOC
- classes: `SemClusterByDataframe`
- decorators: `pd.api.extensions.register_dataframe_accessor('sem_cluster_by')`, `operator_cache`

### `lotus/sem_ops/sem_dedup.py` — 92 LOC
- classes: `SemDedupByDataframe`
- decorators: `pd.api.extensions.register_dataframe_accessor('sem_dedup')`, `operator_cache`

### `lotus/sem_ops/sem_extract.py` — 257 LOC
- classes: `SemExtractDataFrame`
- functions: `sem_extract`
- decorators: `pd.api.extensions.register_dataframe_accessor('sem_extract')`, `operator_cache`

### `lotus/sem_ops/sem_filter.py` — 670 LOC
- classes: `SemFilterDataframe`
- functions: `sem_filter`, `learn_filter_cascade_thresholds`
- decorators: `pd.api.extensions.register_dataframe_accessor('sem_filter')`, `operator_cache`

### `lotus/sem_ops/sem_index.py` — 78 LOC
- classes: `SemIndexDataframe`
- decorators: `pd.api.extensions.register_dataframe_accessor('sem_index')`, `operator_cache`

### `lotus/sem_ops/sem_join.py` — 845 LOC
- classes: `SemJoinDataframe`
- functions: `sem_join`, `sem_join_cascade`, `run_sem_sim_join`, `map_l1_to_l2`, `join_optimizer`, `learn_join_cascade_threshold`
- decorators: `pd.api.extensions.register_dataframe_accessor('sem_join')`, `operator_cache`

### `lotus/sem_ops/sem_map.py` — 280 LOC
- classes: `SemMapDataframe`
- functions: `sem_map`
- decorators: `pd.api.extensions.register_dataframe_accessor('sem_map')`, `operator_cache`

### `lotus/sem_ops/sem_partition_by.py` — 68 LOC
- classes: `SemPartitionByDataframe`
- decorators: `pd.api.extensions.register_dataframe_accessor('sem_partition_by')`, `operator_cache`

### `lotus/sem_ops/sem_search.py` — 158 LOC
- classes: `SemSearchDataframe`
- decorators: `pd.api.extensions.register_dataframe_accessor('sem_search')`, `operator_cache`

### `lotus/sem_ops/sem_sim_join.py` — 167 LOC
- classes: `SemSimJoinDataframe`
- decorators: `pd.api.extensions.register_dataframe_accessor('sem_sim_join')`, `operator_cache`

### `lotus/sem_ops/sem_topk.py` — 848 LOC
- classes: `HeapDoc`, `SemTopKDataframe`
- functions: `get_match_prompt_binary`, `parse_ans_binary`, `compare_batch_binary`, `compare_batch_binary_cascade`, `llm_naive_sort`, `llm_quicksort`, `llm_heapsort`
- decorators: `pd.api.extensions.register_dataframe_accessor('sem_topk')`, `operator_cache`

### `lotus/settings.py` — 77 LOC
- classes: `Settings`

### `lotus/types.py` — 289 LOC
- classes: `LMOutput`, `LMStats`, `LogprobsForCascade`, `LogprobsForFilterCascade`, `SemanticMapPostprocessOutput`, `SemanticMapOutput`, `SemanticExtractPostprocessOutput`, `SemanticExtractOutput`, `SemanticFilterPostprocessOutput`, `SemanticFilterOutput`, `SemanticAggOutput`, `LongContextStrategy`, `SemanticJoinOutput`, `ProxyModel`, `CascadeArgs`, `SemanticTopKOutput`, `RMOutput`, `RerankerOutput`, `SerializationFormat`, `UsageLimit`, `LotusException`, `LotusUsageLimitException`, `ReasoningStrategy`

### `lotus/utils.py` — 135 LOC
- functions: `cluster`, `fetch_image`, `show_safe_mode`

### `lotus/vector_store/__init__.py` — 7 LOC

### `lotus/vector_store/faiss_vs.py` — 78 LOC
- classes: `FaissVS`

### `lotus/vector_store/qdrant_vs.py` — 172 LOC
- classes: `QdrantVS`

### `lotus/vector_store/vs.py` — 59 LOC
- classes: `VS`

### `lotus/vector_store/weaviate_vs.py` — 123 LOC
- classes: `WeaviateVS`

## Tests Seen
- `tests/connector_tests.py`: 2 tests — `test_SQL_db`, `test_minio`
- `tests/deepseek_cot_tests.py`: 5 tests — `test_deepseek_filter_cot_basic`, `test_deepseek_map_cot_basic`, `test_deepseek_top_k_with_negative_reviews`, `test_deepseek_filter_cot_fewshot`, `test_deepseek_map_cot_fewshot`
- `tests/test_ast.py`: 3 tests — `test_lazyframe_load_sem_index_appends_node`, `test_lazyframe_load_sem_index_executes_accessor`, `test_lazyframe_copy_preserves_source_binding_with_multi_input_dict`
- `tests/test_extract_cot.py`: 6 tests — `test_sem_extract_cot_basic`, `test_sem_extract_cot_with_quotes`, `test_sem_extract_cot_consistency`, `test_sem_extract_cot_vs_regular`, `test_sem_extract_cot_empty_data`, `test_sem_extract_cot_missing_info`
- `tests/test_gepa_optimizer.py`: 1 tests — `test_gepa_optimizer_end_to_end`
- `tests/test_lm_defaults.py`: 9 tests — `test_standard_model_keeps_512_default`, `test_reasoning_model_gets_larger_default`, `test_o_series_detected_as_reasoning`, `test_explicit_max_tokens_wins_on_reasoning_model`, `test_explicit_max_tokens_wins_on_standard_model`, `test_unknown_model_falls_back_to_standard_default`, `test_reasoning_detection`, `test_truncation_warning_includes_configure_hint`, `test_truncation_warning_standard_model`
- `tests/test_long_context_strategy.py`: 5 tests — `test_long_context_short_text_all_columns`, `test_long_context_long_text_one_column`, `test_long_context_long_text_multiple_columns`, `test_long_context_edge_case_empty_dataframe`, `test_long_context_edge_case_single_row`
