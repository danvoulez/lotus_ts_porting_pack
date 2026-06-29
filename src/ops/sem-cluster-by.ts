import type { Cache } from "../cache/cache.js"
import type { LotusContext } from "../context/lotus-context.js"
import type { LotusTable } from "../table/lotus-table.js"
import { withOperatorCache } from "../cache/operator-cache.js"
import { kmeans } from "./kmeans.js"

export interface SemClusterByOptions {
  context?: LotusContext
  ncentroids?: number
  niter?: number
  outputColumn?: string
}

export async function semClusterBy<Row extends Record<string, unknown>>(
  table: LotusTable<Row>,
  column: string,
  options: SemClusterByOptions = {}
): Promise<LotusTable<Row & Record<string, number>>> {
  const ctx = options.context
  if (!ctx) throw new Error("SemClusterBy requires LotusContext")

  const run = async (): Promise<LotusTable<Row & Record<string, number>>> => {
    const embeddings = ctx.embeddings
    if (!embeddings) throw new Error("SemClusterBy requires an EmbeddingProvider in LotusContext")

    const requestedCentroids = options.ncentroids ?? 3
    const texts = table.rows.map((row) => String(row[column] ?? ""))
    const vectors = await embeddings.embed(texts)

    const outputColumn = options.outputColumn ?? "_cluster"
    const ncentroids = Math.min(requestedCentroids, vectors.length)
    const { assignments } = kmeans(vectors, ncentroids, options.niter ?? 20)

    const newRows = table.rows.map((row, i) => ({
      ...row,
      [outputColumn]: assignments[i],
    })) as Array<Row & Record<string, number>>

    return {
      rows: newRows,
      rowMeta: table.rowMeta.slice(),
      attrs: { ...table.attrs },
    }
  }

  if (ctx.enableCache && ctx.cache) {
    return (await withOperatorCache(
      {
        operator: "semClusterBy",
        cache: ctx.cache as Cache<LotusTable<Row & Record<string, number>>>,
        options: options as unknown as Record<string, unknown>,
        input: table as LotusTable<Record<string, unknown>>,
      },
      run
    )) as LotusTable<Row & Record<string, number>>
  }

  return await run()
}
