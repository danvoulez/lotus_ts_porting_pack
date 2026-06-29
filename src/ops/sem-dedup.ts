import type { Cache } from "../cache/cache.js"
import type { LotusContext } from "../context/lotus-context.js"
import type { LotusTable } from "../table/lotus-table.js"
import type { VectorStore } from "../vector-store/vector-store.js"
import { withOperatorCache } from "../cache/operator-cache.js"

export interface SemDedupOptions {
  context?: LotusContext
  column?: string
  threshold?: number
  vectorStore?: VectorStore
}

function findConnectedComponents(pairs: Array<[string, string]>): string[][] {
  const graph = new Map<string, Set<string>>()
  for (const [a, b] of pairs) {
    if (!graph.has(a)) graph.set(a, new Set())
    if (!graph.has(b)) graph.set(b, new Set())
    graph.get(a)!.add(b)
    graph.get(b)!.add(a)
  }

  const visited = new Set<string>()
  const components: string[][] = []
  for (const node of graph.keys()) {
    if (visited.has(node)) continue
    const component: string[] = []
    const stack = [node]
    while (stack.length > 0) {
      const current = stack.pop()!
      if (visited.has(current)) continue
      visited.add(current)
      component.push(current)
      for (const neighbor of graph.get(current) ?? []) {
        if (!visited.has(neighbor)) stack.push(neighbor)
      }
    }
    components.push(component)
  }
  return components
}

export async function semDedup<Row extends Record<string, unknown>>(
  table: LotusTable<Row>,
  options: SemDedupOptions = {}
): Promise<LotusTable<Row>> {
  const ctx = options.context
  if (!ctx) throw new Error("SemDedup requires LotusContext")

  const run = async (): Promise<LotusTable<Row>> => {
    const embeddings = ctx.embeddings
    const column = options.column ?? "text"
    const threshold = options.threshold ?? 0.9
    const vectorStore = options.vectorStore ?? (table.attrs[`index_column:${column}`] as VectorStore | undefined)
    if (!embeddings) throw new Error("SemDedup requires an EmbeddingProvider in LotusContext")
    if (!vectorStore) throw new Error(`SemDedup requires a VectorStore for column ${column}`)

    const texts = table.rows.map((row) => String(row[column] ?? ""))
    const vectors = await embeddings.embed(texts)

    const indexById = new Map(table.rowMeta.map((meta, i) => [meta.rowId, i]))
    const pairs: Array<[string, string]> = []
    for (let i = 0; i < table.rows.length; i++) {
      const results = await vectorStore.search(vectors[i], table.rows.length)
      for (const result of results) {
        const j = indexById.get(result.id)
        if (j === undefined || j === i) continue
        if (result.score >= threshold) {
          const a = texts[i]
          const b = texts[j]
          if (a !== b) {
            pairs.push([a, b])
          }
        }
      }
    }

    const components = findConnectedComponents(pairs)
    const removed = new Set<string>()
    for (const component of components) {
      for (let i = 1; i < component.length; i++) {
        removed.add(component[i])
      }
    }

    return {
      rows: table.rows.filter((row) => !removed.has(String(row[column] ?? ""))),
      rowMeta: table.rowMeta.filter((_, i) => !removed.has(texts[i])),
      attrs: { ...table.attrs },
    }
  }

  if (ctx.enableCache && ctx.cache) {
    return (await withOperatorCache(
      {
        operator: "semDedup",
        cache: ctx.cache as Cache<LotusTable<Row>>,
        options: options as unknown as Record<string, unknown>,
        input: table as LotusTable<Record<string, unknown>>,
      },
      run
    )) as LotusTable<Row>
  }

  return await run()
}
