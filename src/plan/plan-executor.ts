import type { LotusContext } from "../context/lotus-context.js"
import type { LotusTable } from "../table/lotus-table.js"
import { semFilter } from "../ops/sem-filter.js"
import { semMap } from "../ops/sem-map.js"
import { semExtract } from "../ops/sem-extract.js"
import { semIndex } from "../ops/sem-index.js"
import { semSearch } from "../ops/sem-search.js"
import { semAgg } from "../ops/sem-agg.js"
import { semClusterBy } from "../ops/sem-cluster-by.js"
import { semJoin } from "../ops/sem-join.js"
import { semSimJoin } from "../ops/sem-sim-join.js"
import { semTopK } from "../ops/sem-topk.js"
import { semDedup } from "../ops/sem-dedup.js"
import type { LotusPlanNode } from "./plan.js"

export async function executePlan(
  nodes: LotusPlanNode[],
  input: LotusTable<Record<string, unknown>>,
  context?: LotusContext
): Promise<LotusTable<Record<string, unknown>>> {
  let current: LotusTable<Record<string, unknown>> | undefined

  for (const node of nodes) {
    switch (node.kind) {
      case "source": {
        current = input
        break
      }
      case "sem_filter": {
        if (!current) throw new Error("No source before sem_filter")
        current = await semFilter(current, node.langex, { ...node.options, context })
        break
      }
      case "sem_map": {
        if (!current) throw new Error("No source before sem_map")
        current = await semMap(current, node.langex, { ...node.options, context })
        break
      }
      case "sem_extract": {
        if (!current) throw new Error("No source before sem_extract")
        current = await semExtract(current, { ...node.options, context })
        break
      }
      case "sem_index": {
        if (!current) throw new Error("No source before sem_index")
        current = await semIndex(current, node.column, { ...node.options, context })
        break
      }
      case "sem_search": {
        if (!current) throw new Error("No source before sem_search")
        current = await semSearch(current, node.column, node.query, { ...node.options, context })
        break
      }
      case "sem_agg": {
        if (!current) throw new Error("No source before sem_agg")
        current = await semAgg(current, node.instruction, { ...node.options, context })
        break
      }
      case "sem_cluster_by": {
        if (!current) throw new Error("No source before sem_cluster_by")
        current = await semClusterBy(current, node.column, { ...node.options, context })
        break
      }
      case "sem_join": {
        if (!current) throw new Error("No source before sem_join")
        current = await semJoin(current, node.right, node.instruction, { ...node.options, context })
        break
      }
      case "sem_sim_join": {
        if (!current) throw new Error("No source before sem_sim_join")
        current = await semSimJoin(current, node.right, node.k, { ...node.options, context })
        break
      }
      case "sem_topk": {
        if (!current) throw new Error("No source before sem_topk")
        current = await semTopK(current, node.query, { ...node.options, context })
        break
      }
      case "sem_dedup": {
        if (!current) throw new Error("No source before sem_dedup")
        current = await semDedup(current, { ...node.options, context })
        break
      }
      case "pandas_filter": {
        if (!current) throw new Error("No source before pandas_filter")
        const mask = current.rows.map((row) => node.predicate(row))
        current = {
          rows: current.rows.filter((_, i) => mask[i]),
          rowMeta: current.rowMeta.filter((_, i) => mask[i]),
          attrs: { ...current.attrs },
        }
        break
      }
      default: {
        const _exhaustive: never = node
        throw new Error(`Unknown node kind: ${JSON.stringify(_exhaustive)}`)
      }
    }
  }

  if (!current) throw new Error("Plan produced no output")
  return current
}
