import type { Cache } from "../cache/cache.js"
import type { LotusContext } from "../context/lotus-context.js"
import type { LotusTable } from "../table/lotus-table.js"
import type { VectorStore } from "../vector-store/vector-store.js"
import { withOperatorCache } from "../cache/operator-cache.js"

export interface SemTopKOptions {
  context?: LotusContext
  column?: string
  k?: number
  vectorStore?: VectorStore
  returnScores?: boolean
  scoreSuffix?: string
}

export async function semTopK<Row extends Record<string, unknown>>(
  table: LotusTable<Row>,
  query: string,
  options: SemTopKOptions = {}
): Promise<LotusTable<Row & Record<string, number | null>>> {
  const ctx = options.context
  if (!ctx) throw new Error("SemTopK requires LotusContext")

  const run = async (): Promise<LotusTable<Row & Record<string, number | null>>> => {
    const embeddings = ctx.embeddings
    const column = options.column ?? "text"
    const k = options.k ?? 10
    const vectorStore = options.vectorStore ?? (table.attrs[`index_column:${column}`] as VectorStore | undefined)
    if (!embeddings) throw new Error("SemTopK requires an EmbeddingProvider in LotusContext")
    if (!vectorStore) throw new Error(`SemTopK requires a VectorStore for column ${column}`)

    const queryVectors = await embeddings.embed([query])
    const results = await vectorStore.search(queryVectors[0], Math.min(k, table.rows.length))
    const scoreSuffix = options.returnScores ? (options.scoreSuffix ?? "_sim_score") : undefined

    const indexById = new Map(table.rowMeta.map((meta, i) => [meta.rowId, i]))
    const newRows: Array<Row & Record<string, number | null>> = []
    const newRowMeta = []
    for (const result of results) {
      const idx = indexById.get(result.id)
      if (idx === undefined) continue
      const row = table.rows[idx]
      const scoreCol = scoreSuffix ? { [scoreSuffix]: result.score } : {}
      newRows.push({ ...row, ...scoreCol } as Row & Record<string, number | null>)
      newRowMeta.push(table.rowMeta[idx])
    }

    return {
      rows: newRows,
      rowMeta: newRowMeta,
      attrs: { ...table.attrs },
    }
  }

  if (ctx.enableCache && ctx.cache) {
    return (await withOperatorCache(
      {
        operator: "semTopK",
        cache: ctx.cache as Cache<LotusTable<Row & Record<string, number | null>>>,
        options: options as unknown as Record<string, unknown>,
        input: table as LotusTable<Record<string, unknown>>,
      },
      run
    )) as LotusTable<Row & Record<string, number | null>>
  }

  return await run()
}
