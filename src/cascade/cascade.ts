import type { LotusContext } from "../context/lotus-context.js"
import type { LMProviderResponse } from "../providers/lm-provider.js"
import { completeBatchWithUsage } from "../usage/record-usage.js"

export interface CascadeArgs {
  helperModel?: "embeddings" | "lm"
  posThreshold?: number
  negThreshold?: number
  samplingPercentage?: number
}

export async function runCascadeFilter(
  ctx: LotusContext,
  items: string[],
  instruction: string,
  maxTokens: number,
  args: CascadeArgs = {}
): Promise<boolean[]> {
  const helper = ctx.helperLm ?? ctx.lm
  const posThreshold = args.posThreshold ?? 0.9
  const negThreshold = args.negThreshold ?? 0.1

  // Helper pass: classify as yes/no/uncertain based on confidence.
  const helperRequests = items.map((item) => ({
    messages: [
      {
        role: "user" as const,
        content: `Rate confidence (0-1) that the following satisfies the instruction.\n\nInstruction: ${instruction}\n\nItem: ${item}\n\nRespond with only a number between 0 and 1.`,
      },
    ],
  }))

  const helperResponses = await completeBatchWithUsage(ctx, helper, helperRequests, { maxTokens: 8 })
  const scores = helperResponses.map((r) => parseFloat(r.text))

  const results: boolean[] = []
  const uncertainIndices: number[] = []
  for (let i = 0; i < items.length; i++) {
    if (!Number.isNaN(scores[i]) && scores[i] >= posThreshold) {
      results[i] = true
    } else if (!Number.isNaN(scores[i]) && scores[i] <= negThreshold) {
      results[i] = false
    } else {
      results[i] = false
      uncertainIndices.push(i)
    }
  }

  if (uncertainIndices.length > 0) {
    const oracleRequests = uncertainIndices.map((i) => ({
      messages: [
        {
          role: "user" as const,
          content: `Does the following item satisfy the instruction? Answer True or False.\n\nInstruction: ${instruction}\n\nItem: ${items[i]}`,
        },
      ],
    }))
    const oracleResponses = await completeBatchWithUsage(ctx, ctx.lm, oracleRequests, { maxTokens })
    for (let j = 0; j < uncertainIndices.length; j++) {
      const text = oracleResponses[j]?.text.toLowerCase() ?? ""
      results[uncertainIndices[j]] = text.startsWith("true") || text.includes("true")
    }
  }

  return results
}
