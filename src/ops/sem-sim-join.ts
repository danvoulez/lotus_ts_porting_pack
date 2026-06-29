import type { Cache } from "../cache/cache.js"
import type { LotusContext } from "../context/lotus-context.js"
import type { LotusTable } from "../table/lotus-table.js"
import type { VectorStore } from "../vector-store/vector-store.js"
import { mergePrefixedRows } from "./join-columns.js"
import { withOperatorCache } from "../cache/operator-cache.js"

export interface SemSimJoinOptions {
  context?: LotusContext
  leftColumn?: string
  rightColumn?: string
  leftSuffix?: string
  rightSuffix?: string
  scoreSuffix?: string
  vectorStore?: VectorStore
}

export async function semSimJoin<LeftRow extends Record<string, unknown>, RightRow extends Record<string, unknown>>(
  left: LotusTable<LeftRow>,
  right: LotusTable<RightRow>,
  k: number,
  options: SemSimJoinOptions = {}
): Promise<LotusTable<LeftRow & Record<string, unknown>>> {
  const ctx = options.context
  if (!ctx) throw new Error("SemSimJoin requires LotusContext")

  const run = async (): Promise<LotusTable<LeftRow & Record<string, unknown>>> => {
    const embeddings = ctx.embeddings
    const leftColumn = options.leftColumn ?? "left"
    const rightColumn = options.rightColumn ?? "right"
    const leftSuffix = options.leftSuffix ?? "_l"
    const rightSuffix = options.rightSuffix ?? "_r"
    const scoreSuffix = options.scoreSuffix ?? "_scores"
    const vectorStore = options.vectorStore ?? (right.attrs[`index_column:${rightColumn}`] as VectorStore | undefined)
    if (!embeddings) throw new Error("SemSimJoin requires an EmbeddingProvider in LotusContext")
    if (!vectorStore) throw new Error(`SemSimJoin requires a VectorStore for column ${rightColumn}`)

    const leftTexts = left.rows.map((row) => String(row[leftColumn] ?? ""))
    const leftVectors = await embeddings.embed(leftTexts)

    const rightIndexById = new Map(right.rowMeta.map((meta, i) => [meta.rowId, i]))

    const joinedRows: Array<LeftRow & Record<string, unknown>> = []
    const joinedRowMeta = []
    for (let i = 0; i < left.rows.length; i++) {
      const results = await vectorStore.search(leftVectors[i], Math.min(k, right.rows.length))
      for (const result of results) {
        const rightIdx = rightIndexById.get(result.id)
        if (rightIdx === undefined) continue
        const merged = mergePrefixedRows(left.rows[i], leftSuffix, right.rows[rightIdx], rightSuffix)
        joinedRows.push({ ...merged, [scoreSuffix]: result.score } as LeftRow & Record<string, unknown>)
        joinedRowMeta.push({
          rowId: `${left.rowMeta[i].rowId}:${right.rowMeta[rightIdx].rowId}`,
          sourceIndex: i,
        })
      }
    }

    return {
      rows: joinedRows,
      rowMeta: joinedRowMeta,
      attrs: { ...left.attrs },
    }
  }

  if (ctx.enableCache && ctx.cache) {
    return (await withOperatorCache(
      {
        operator: "semSimJoin",
        cache: ctx.cache as Cache<LotusTable<LeftRow & Record<string, unknown>>>,
        options: options as unknown as Record<string, unknown>,
        input: left as LotusTable<Record<string, unknown>>,
        computeKey: async (keyInput) => {
          const { createHash } = await import("node:crypto")
          const payload = {
            operator: keyInput.operator,
            left: keyInput.table,
            right: right as LotusTable<Record<string, unknown>>,
            k,
            options: keyInput.options,
          }
          return createHash("sha256").update(JSON.stringify(payload)).digest("hex")
        },
      },
      run
    )) as LotusTable<LeftRow & Record<string, unknown>>
  }

  return await run()
}
