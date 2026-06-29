import type { Cache } from "../cache/cache.js"
import type { LotusContext } from "../context/lotus-context.js"
import type { LotusTable } from "../table/lotus-table.js"
import type { VectorStore } from "../vector-store/vector-store.js"
import { withOperatorCache } from "../cache/operator-cache.js"

export interface SemIndexOptions {
  context?: LotusContext
  vectorStore?: VectorStore
}

export async function semIndex<Row extends Record<string, unknown>>(
  table: LotusTable<Row>,
  column: string,
  options: SemIndexOptions = {}
): Promise<LotusTable<Row>> {
  const ctx = options.context
  if (!ctx) throw new Error("SemIndex requires LotusContext")

  const run = async (): Promise<LotusTable<Row>> => {
    const embeddings = ctx.embeddings
    const vectorStore = options.vectorStore ?? ctx.vectorStore
    if (!embeddings) throw new Error("SemIndex requires an EmbeddingProvider in LotusContext")
    if (!vectorStore) throw new Error("SemIndex requires a VectorStore")

    const texts = table.rows.map((row) => String(row[column] ?? ""))
    const vectors = await embeddings.embed(texts)
    const records = table.rows.map((row, i) => ({
      id: table.rowMeta[i].rowId,
      vector: vectors[i],
      payload: row as Record<string, unknown>,
    }))
    await vectorStore.add(records)

    return {
      rows: table.rows.slice(),
      rowMeta: table.rowMeta.slice(),
      attrs: {
        ...table.attrs,
        [`index_column:${column}`]: vectorStore,
      },
    }
  }

  if (ctx.enableCache && ctx.cache) {
    return (await withOperatorCache(
      {
        operator: "semIndex",
        cache: ctx.cache as Cache<LotusTable<Row>>,
        options: options as unknown as Record<string, unknown>,
        input: table as LotusTable<Record<string, unknown>>,
      },
      run
    )) as LotusTable<Row>
  }

  return await run()
}
