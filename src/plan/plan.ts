import type { SemAggOptions } from "../ops/sem-agg.js"
import type { SemClusterByOptions } from "../ops/sem-cluster-by.js"
import type { SemDedupOptions } from "../ops/sem-dedup.js"
import type { SemExtractOptions } from "../ops/sem-extract.js"
import type { SemFilterOptions } from "../ops/sem-filter.js"
import type { SemJoinOptions } from "../ops/sem-join.js"
import type { SemMapOptions } from "../ops/sem-map.js"
import type { SemSearchOptions } from "../ops/sem-search.js"
import type { SemIndexOptions } from "../ops/sem-index.js"
import type { SemSimJoinOptions } from "../ops/sem-sim-join.js"
import type { SemTopKOptions } from "../ops/sem-topk.js"
import type { LotusTable } from "../table/lotus-table.js"
import type { VectorStore } from "../vector-store/vector-store.js"

export interface SourceNode {
  kind: "source"
  id: string
  schema?: Record<string, string>
}

export interface SemFilterNode {
  kind: "sem_filter"
  id: string
  langex: string
  options: SemFilterOptions
}

export interface SemMapNode {
  kind: "sem_map"
  id: string
  langex: string
  options: SemMapOptions
}

export interface SemExtractNode {
  kind: "sem_extract"
  id: string
  options: SemExtractOptions
}

export interface SemIndexNode {
  kind: "sem_index"
  id: string
  column: string
  options: SemIndexOptions & { vectorStore?: VectorStore }
}

export interface SemSearchNode {
  kind: "sem_search"
  id: string
  column: string
  query: string
  options: SemSearchOptions
}

export interface SemAggNode {
  kind: "sem_agg"
  id: string
  instruction: string
  options: SemAggOptions
}

export interface SemClusterByNode {
  kind: "sem_cluster_by"
  id: string
  column: string
  options: SemClusterByOptions
}

export interface SemJoinNode {
  kind: "sem_join"
  id: string
  right: LotusTable<Record<string, unknown>>
  instruction: string
  options: SemJoinOptions
}

export interface SemSimJoinNode {
  kind: "sem_sim_join"
  id: string
  right: LotusTable<Record<string, unknown>>
  k: number
  options: SemSimJoinOptions
}

export interface SemTopKNode {
  kind: "sem_topk"
  id: string
  query: string
  options: SemTopKOptions
}

export interface SemDedupNode {
  kind: "sem_dedup"
  id: string
  options: SemDedupOptions
}

export interface PandasFilterNode {
  kind: "pandas_filter"
  id: string
  predicate: (row: Record<string, unknown>) => boolean
}

export type LotusPlanNode =
  | SourceNode
  | SemFilterNode
  | SemMapNode
  | SemExtractNode
  | SemIndexNode
  | SemSearchNode
  | SemAggNode
  | SemClusterByNode
  | SemJoinNode
  | SemSimJoinNode
  | SemTopKNode
  | SemDedupNode
  | PandasFilterNode

export interface LotusPlan {
  readonly nodes: LotusPlanNode[]
}
