import type { LotusContext } from "../context/lotus-context.js"
import { completeBatchWithUsage } from "../usage/record-usage.js"
import type { LotusPlanNode } from "./plan.js"

export interface GEPAOptimizerOptions {
  context: LotusContext
  maxIterations?: number
}

const REWRITE_PROMPT = (instruction: string) =>
  `Rewrite the following natural-language instruction to be more precise and effective for an LLM filter. ` +
  `Output only the rewritten instruction, nothing else.\n\nInstruction: ${instruction}\n\nRewritten:`

export async function optimizeWithGEPA(
  nodes: readonly LotusPlanNode[],
  options: GEPAOptimizerOptions
): Promise<LotusPlanNode[]> {
  const ctx = options.context
  const optimized: LotusPlanNode[] = []

  for (const node of nodes) {
    if (node.kind === "sem_filter" || node.kind === "sem_map" || node.kind === "sem_search") {
      const instruction =
        node.kind === "sem_filter"
          ? node.langex
          : node.kind === "sem_map"
            ? node.langex
            : node.query

      const response = await completeBatchWithUsage(
        ctx,
        ctx.lm,
        [
          {
            messages: [{ role: "user", content: REWRITE_PROMPT(instruction) }],
          },
        ],
        { maxTokens: 64 }
      )

      let rewritten = response[0]?.text.trim() ?? instruction

      // Preserve column references: if the original had {col} placeholders and the rewrite lost them, fall back.
      const originalRefs = new Set((instruction.match(/\{[^{}]+\}/g) ?? []))
      const rewrittenRefs = new Set((rewritten.match(/\{[^{}]+\}/g) ?? []))
      const lostRef = Array.from(originalRefs).some((ref) => !rewrittenRefs.has(ref))
      if (lostRef) {
        rewritten = instruction
      }

      if (rewritten && rewritten !== instruction) {
        optimized.push({
          ...node,
          ...(node.kind === "sem_filter"
            ? { langex: rewritten }
            : node.kind === "sem_map"
              ? { langex: rewritten }
              : { query: rewritten }),
        } as LotusPlanNode)
        continue
      }
    }
    optimized.push(node)
  }

  return optimized
}
