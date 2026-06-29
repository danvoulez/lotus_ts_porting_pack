import type { LotusContext } from "../context/lotus-context.js"
import type { LotusTable } from "../table/lotus-table.js"
import type { ExtractSchema } from "../ops/prompt-compiler.js"
import type { VectorStore } from "../vector-store/vector-store.js"
import { executePlan } from "./plan-executor.js"
import { optimizePlan } from "./optimizer.js"
import type { LotusPlan, LotusPlanNode } from "./plan.js"
import type { SemClusterByOptions } from "../ops/sem-cluster-by.js"

export interface LazyTableExecuteOptions {
  context?: LotusContext
  optimize?: boolean
}

export class LazyTable {
  readonly plan: LotusPlan

  constructor(nodes: LotusPlanNode[] = [{ kind: "source", id: "source" }]) {
    this.plan = { nodes }
  }

  private append(node: LotusPlanNode): LazyTable {
    return new LazyTable([...this.plan.nodes, node])
  }

  semFilter(langex: string, options: Omit<import("../ops/sem-filter.js").SemFilterOptions, "context"> = {}): LazyTable {
    return this.append({
      kind: "sem_filter",
      id: crypto.randomUUID(),
      langex,
      options: options as import("../ops/sem-filter.js").SemFilterOptions,
    })
  }

  semMap(langex: string, options: Omit<import("../ops/sem-map.js").SemMapOptions, "context"> = {}): LazyTable {
    return this.append({
      kind: "sem_map",
      id: crypto.randomUUID(),
      langex,
      options: options as import("../ops/sem-map.js").SemMapOptions,
    })
  }

  semExtract(options: Omit<import("../ops/sem-extract.js").SemExtractOptions, "context">): LazyTable {
    return this.append({
      kind: "sem_extract",
      id: crypto.randomUUID(),
      options: options as import("../ops/sem-extract.js").SemExtractOptions,
    })
  }

  semIndex(column: string, options: { context?: LotusContext; vectorStore?: VectorStore } = {}): LazyTable {
    return this.append({
      kind: "sem_index",
      id: crypto.randomUUID(),
      column,
      options,
    })
  }

  semSearch(column: string, query: string, options: Omit<import("../ops/sem-search.js").SemSearchOptions, "context"> = {}): LazyTable {
    return this.append({
      kind: "sem_search",
      id: crypto.randomUUID(),
      column,
      query,
      options: options as import("../ops/sem-search.js").SemSearchOptions,
    })
  }

  semAgg(instruction: string, options: Omit<import("../ops/sem-agg.js").SemAggOptions, "context"> = {}): LazyTable {
    return this.append({
      kind: "sem_agg",
      id: crypto.randomUUID(),
      instruction,
      options: options as import("../ops/sem-agg.js").SemAggOptions,
    })
  }

  semClusterBy(column: string, options: Omit<SemClusterByOptions, "context"> = {}): LazyTable {
    return this.append({
      kind: "sem_cluster_by",
      id: crypto.randomUUID(),
      column,
      options: options as SemClusterByOptions,
    })
  }

  semJoin(right: LotusTable<Record<string, unknown>>, instruction: string, options: Omit<import("../ops/sem-join.js").SemJoinOptions, "context"> = {}): LazyTable {
    return this.append({
      kind: "sem_join",
      id: crypto.randomUUID(),
      right,
      instruction,
      options: options as import("../ops/sem-join.js").SemJoinOptions,
    })
  }

  semSimJoin(right: LotusTable<Record<string, unknown>>, k: number, options: Omit<import("../ops/sem-sim-join.js").SemSimJoinOptions, "context"> = {}): LazyTable {
    return this.append({
      kind: "sem_sim_join",
      id: crypto.randomUUID(),
      right,
      k,
      options: options as import("../ops/sem-sim-join.js").SemSimJoinOptions,
    })
  }

  semTopK(query: string, options: Omit<import("../ops/sem-topk.js").SemTopKOptions, "context"> = {}): LazyTable {
    return this.append({
      kind: "sem_topk",
      id: crypto.randomUUID(),
      query,
      options: options as import("../ops/sem-topk.js").SemTopKOptions,
    })
  }

  semDedup(options: Omit<import("../ops/sem-dedup.js").SemDedupOptions, "context"> = {}): LazyTable {
    return this.append({
      kind: "sem_dedup",
      id: crypto.randomUUID(),
      options: options as import("../ops/sem-dedup.js").SemDedupOptions,
    })
  }

  filter(predicate: (row: Record<string, unknown>) => boolean): LazyTable {
    return this.append({
      kind: "pandas_filter",
      id: crypto.randomUUID(),
      predicate,
    })
  }

  async optimize(context?: LotusContext): Promise<LazyTable> {
    const nodes = await optimizePlan(this.plan.nodes, { context, enableGEPA: true })
    return new LazyTable(nodes)
  }

  async execute(input: LotusTable<Record<string, unknown>>, options: LazyTableExecuteOptions = {}): Promise<LotusTable<Record<string, unknown>>> {
    const optimize = options.optimize ?? true
    const plan = optimize ? await optimizePlan(this.plan.nodes, { context: options.context }) : this.plan.nodes
    return await executePlan(plan, input, options.context)
  }
}
