# 04 — Parity Test Plan

The TypeScript port should be validated against behavior, not file names.

## Golden fixture principle

For every phase-1 operator, create a Python fixture that records:

- input rows
- langex/instruction
- examples, if any
- mocked LM raw outputs
- expected parsed outputs
- expected result table
- usage/cost trace if applicable

The TS tests should consume the same fixture and produce the same output.

## Phase 1 required fixtures

| Fixture | Python source behavior | TS assertion |
|---|---|---|
| langex_basic | `{title}` extraction | same ordered column refs |
| filter_true_false | `filter_postprocess` | same boolean/default handling |
| filter_explanations | filter raw output with explanation | same explanation extraction |
| map_basic | `map_postprocess` | same output column values |
| extract_json | `extract_postprocess` | same object extraction |
| context_override | `settings.context(...)` | AsyncLocalStorage override isolation |
| cache_key_stability | operator cache key | canonical JSON stable hash |

## Python tests to mine first

The uploaded repo includes these relevant tests:

- `tests/connector_tests.py` — 2 tests: test_SQL_db, test_minio
- `tests/deepseek_cot_tests.py` — 5 tests: test_deepseek_filter_cot_basic, test_deepseek_map_cot_basic, test_deepseek_top_k_with_negative_reviews, test_deepseek_filter_cot_fewshot, test_deepseek_map_cot_fewshot
- `tests/test_ast.py` — 3 tests: test_lazyframe_load_sem_index_appends_node, test_lazyframe_load_sem_index_executes_accessor, test_lazyframe_copy_preserves_source_binding_with_multi_input_dict
- `tests/test_extract_cot.py` — 6 tests: test_sem_extract_cot_basic, test_sem_extract_cot_with_quotes, test_sem_extract_cot_consistency, test_sem_extract_cot_vs_regular, test_sem_extract_cot_empty_data, test_sem_extract_cot_missing_info
- `tests/test_gepa_optimizer.py` — 1 tests: test_gepa_optimizer_end_to_end
- `tests/test_lm_defaults.py` — 9 tests: test_standard_model_keeps_512_default, test_reasoning_model_gets_larger_default, test_o_series_detected_as_reasoning, test_explicit_max_tokens_wins_on_reasoning_model, test_explicit_max_tokens_wins_on_standard_model, test_unknown_model_falls_back_to_standard_default, test_reasoning_detection, test_truncation_warning_includes_configure_hint
- `tests/test_long_context_strategy.py` — 5 tests: test_long_context_short_text_all_columns, test_long_context_long_text_one_column, test_long_context_long_text_multiple_columns, test_long_context_edge_case_empty_dataframe, test_long_context_edge_case_single_row


## Important note

Many Python tests rely on live providers or Python-only libraries. For TS phase 1, mock the LM boundary. Provider integration tests come after semantic parity tests.
