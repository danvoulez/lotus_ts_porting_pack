import type { LotusContext } from "../context/lotus-context.js"
import type { LMProvider, LMProviderResponse } from "../providers/lm-provider.js"

export async function completeBatchWithUsage(
  ctx: LotusContext,
  provider: LMProvider,
  requests: Parameters<LMProvider["completeBatch"]>[0],
  options: Parameters<LMProvider["completeBatch"]>[1]
): Promise<LMProviderResponse[]> {
  const responses = await provider.completeBatch(requests, options)
  for (const response of responses) {
    if (response.usage) {
      ctx.usageMeter.record({
        promptTokens: response.usage.promptTokens,
        completionTokens: response.usage.completionTokens,
        totalTokens: response.usage.totalTokens,
        calls: 1,
      })
    }
  }
  return responses
}

export async function estimateTokens(ctx: LotusContext, text: string): Promise<number> {
  const result = ctx.lm.countTokens?.(text)
  if (result === undefined) return text.split(/\s+/).filter(Boolean).length
  return await result
}
