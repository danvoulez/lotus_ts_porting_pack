import type { LotusContext } from "../context/lotus-context.js"
import type { LotusPlanNode } from "./plan.js"
import { optimizeWithGEPA } from "./gepa-optimizer.js"

export interface OptimizePlanOptions {
  context?: LotusContext
  enableGEPA?: boolean
}

export async function optimizePlan(
  nodes: readonly LotusPlanNode[],
  options: OptimizePlanOptions = {}
): Promise<LotusPlanNode[]> {
  if (options.enableGEPA && options.context) {
    return await optimizeWithGEPA(pushPredicates(nodes), { context: options.context })
  }
  return pushPredicates(nodes)
}

export function pushPredicates(nodes: readonly LotusPlanNode[]): LotusPlanNode[] {
  const result: LotusPlanNode[] = [...nodes]
  let pushes = 0

  for (let i = 0; i < result.length; i++) {
    if (result[i].kind === "pandas_filter") {
      let j = i
      while (j > 0 && result[j - 1].kind === "sem_filter") {
        const temp = result[j]
        result[j] = result[j - 1]
        result[j - 1] = temp
        j--
        pushes++
      }
    }
  }

  return result
}
