# 02 — Target TypeScript Architecture

## Package layout

```txt
packages/
  lotus-core/      # pure semantic runtime interfaces and baseline operators
  lotus-node/      # Node providers: OpenAI, LiteLLM, Qdrant, Weaviate, SQLite cache
  lotus-adapters/  # Arrow, DuckDB, Arquero, dataframe adapters
  lotus-fixtures/  # Python parity fixtures and mocked LM traces
```

## Core concepts

### `LotusContext`

Holds active providers and runtime policy:

- `lm`
- `helperLm`
- `embeddings`
- `reranker`
- `vectorStore`
- `cache`
- `usageMeter`
- `limits`
- `serialization`

Backed by `AsyncLocalStorage` for request/task-local overrides.

### `LotusTable<Row>`

A typed, explicit replacement for hidden Pandas assumptions:

- rows
- schema
- stable `rowId`
- metadata sidecar
- optional source hash

Do not rely on array index as durable identity.

### `LotusPlan`

A JSON-serializable lazy execution plan:

```ts
type LotusPlanNode =
  | { kind: "source"; tableId: string }
  | { kind: "sem_filter"; langex: string; options: SemFilterOptions }
  | { kind: "sem_map"; langex: string; options: SemMapOptions }
  | { kind: "sem_extract"; inputColumns: string[]; outputSchema: ExtractSchema }
```

This is the right TS-native replacement for the Python `LazyFrame`/Pydantic node system.

## Provider contracts

```ts
interface LMProvider {
  readonly model: string
  readonly capabilities: {
    batch: boolean
    logprobs: boolean
    jsonMode: boolean
    structuredOutput: boolean
    tokenCounting: boolean
  }
  completeBatch(requests: ChatRequest[], options?: LMCallOptions): Promise<LMOutput[]>
  countTokens?(messages: ChatMessage[] | string): Promise<number> | number
}
```

## First API

```ts
const ctx = new LotusContext({ lm })

const filtered = await lotus
  .fromRows(rows, { context: ctx })
  .semFilter("The {title} is a small first-time contributor task")

const mapped = await lotus
  .fromRows(rows, { context: ctx })
  .semMap("Summarize the work implied by {title}", { outputColumn: "summary" })
```

## Why IR first matters

Python gets ergonomics from Pandas accessors. TypeScript should get correctness from explicit plans. Ergonomics can be added on top; hidden table mutation and hidden provider state should not be the foundation.
