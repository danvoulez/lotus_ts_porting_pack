import { AsyncLocalStorage } from "node:async_hooks"
import type { Cache } from "../cache/cache.js"
import type { EmbeddingProvider } from "../providers/embedding-provider.js"
import type { LMProvider } from "../providers/lm-provider.js"
import { UsageMeter } from "../usage/usage-meter.js"
import type { UsageLimit } from "../types/core.js"
import type { VectorStore } from "../vector-store/vector-store.js"

export interface LotusContextOptions {
  lm: LMProvider
  helperLm?: LMProvider
  embeddings?: EmbeddingProvider
  vectorStore?: VectorStore
  enableCache?: boolean
  cache?: Cache
  usageMeter?: UsageMeter
  limits?: UsageLimit
}

export class LotusContext {
  private static storage = new AsyncLocalStorage<LotusContext>()
  readonly usageMeter: UsageMeter
  readonly limits: UsageLimit

  constructor(readonly options: LotusContextOptions) {
    this.usageMeter = options.usageMeter ?? new UsageMeter()
    this.limits = options.limits ?? {}
  }

  static current(): LotusContext | undefined {
    return LotusContext.storage.getStore()
  }

  static async run<T>(context: LotusContext, fn: () => Promise<T>): Promise<T> {
    return await LotusContext.storage.run(context, fn)
  }

  static require(context?: LotusContext): LotusContext {
    const ctx = context ?? LotusContext.current()
    if (!ctx) throw new Error("LotusContext is required")
    return ctx
  }

  get lm(): LMProvider {
    return this.options.lm
  }

  get helperLm(): LMProvider | undefined {
    return this.options.helperLm
  }

  get embeddings(): EmbeddingProvider | undefined {
    return this.options.embeddings
  }

  get vectorStore(): VectorStore | undefined {
    return this.options.vectorStore
  }

  get cache(): Cache | undefined {
    return this.options.cache
  }

  get enableCache(): boolean {
    return this.options.enableCache ?? this.options.cache !== undefined
  }

  checkLimits(estimatedTokens: number, estimatedCalls: number): void {
    const current = this.usageMeter.snapshot()
    if (this.limits.totalTokensLimit !== undefined && current.totalTokens + estimatedTokens > this.limits.totalTokensLimit) {
      throw new Error(
        `Estimated total tokens (${current.totalTokens + estimatedTokens}) exceeds limit (${this.limits.totalTokensLimit})`
      )
    }
    if (this.limits.promptTokensLimit !== undefined && current.promptTokens + estimatedTokens > this.limits.promptTokensLimit) {
      throw new Error(
        `Estimated prompt tokens (${current.promptTokens + estimatedTokens}) exceeds limit (${this.limits.promptTokensLimit})`
      )
    }
    if (this.limits.completionTokensLimit !== undefined && current.completionTokens + estimatedTokens > this.limits.completionTokensLimit) {
      throw new Error(
        `Estimated completion tokens (${current.completionTokens + estimatedTokens}) exceeds limit (${this.limits.completionTokensLimit})`
      )
    }
    if (this.limits.maxCallsLimit !== undefined && current.calls + estimatedCalls > this.limits.maxCallsLimit) {
      throw new Error(
        `Estimated calls (${current.calls + estimatedCalls}) exceeds limit (${this.limits.maxCallsLimit})`
      )
    }
  }
}
