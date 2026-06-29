import type { LotusContext } from "../context/lotus-context.js"
import type { LotusTable } from "../table/lotus-table.js"
import type { ReasoningStrategy } from "../types/core.js"
import type { Cache } from "../cache/cache.js"
import { withOperatorCache } from "../cache/operator-cache.js"
import { validateCols } from "../langex/parse-cols.js"
import { completeBatchWithUsage, estimateTokens } from "../usage/record-usage.js"
import type { CascadeArgs } from "../cascade/cascade.js"
import { runCascadeFilter } from "../cascade/cascade.js"
import { compileFilterPrompt, type FilterExample } from "./prompt-compiler.js"
import { filterPostprocess } from "./postprocessors.js"

export interface SemFilterOptions {
  default?: boolean
  context?: LotusContext
  examples?: FilterExample[]
  strategy?: ReasoningStrategy | null
  reasoningInstructions?: string
  systemPrompt?: string | null
  outputTokens?: [string, string]
  maxTokens?: number
  returnRawOutputs?: boolean
  returnExplanations?: boolean
  safeMode?: boolean
  cascadeArgs?: CascadeArgs
}

export async function semFilter<Row extends Record<string, unknown>>(
  table: LotusTable<Row>,
  langex: string,
  options: SemFilterOptions = {}
): Promise<LotusTable<Row>> {
  const ctx = options.context
  if (!ctx) throw new Error("SemFilter requires LotusContext")
  if (table.rows.length === 0) return { ...table }

  const run = async () => {
    const cols = validateCols(langex, Object.keys(table.rows[0] ?? {}))

    if (options.cascadeArgs) {
      const items = table.rows.map((row) => cols.map((col) => String(row[col] ?? "")).join(" "))
      const parsed = await runCascadeFilter(ctx, items, langex, options.maxTokens ?? 8, options.cascadeArgs)
      return {
        rows: table.rows.filter((_, i) => parsed[i]),
        rowMeta: table.rowMeta.filter((_, i) => parsed[i]),
        attrs: { ...table.attrs },
      }
    }

    const requests = table.rows.map((row) => ({
      messages: compileFilterPrompt(row, cols, langex, {
        examples: options.examples,
        strategy: options.strategy,
        reasoningInstructions: options.reasoningInstructions,
        systemPrompt: options.systemPrompt,
        outputTokens: options.outputTokens,
      }),
    }))

    if (options.safeMode && Object.keys(ctx.limits).length > 0) {
      const samplePrompt = requests[0]?.messages.map((m) => m.content).join("\n") ?? ""
      const estimatedTokensPerCall = (await estimateTokens(ctx, samplePrompt)) + (options.maxTokens ?? 8)
      ctx.checkLimits(estimatedTokensPerCall * requests.length, requests.length)
    }

    const outputs = await completeBatchWithUsage(ctx, ctx.lm, requests, { maxTokens: options.maxTokens ?? 8 })
    const parsed = filterPostprocess(
      outputs.map((x) => x.text),
      options.default ?? true,
      options.outputTokens ?? ["True", "False"]
    )

    return {
      rows: table.rows.filter((_, i) => parsed.outputs[i]),
      rowMeta: table.rowMeta.filter((_, i) => parsed.outputs[i]),
      attrs: { ...table.attrs },
    }
  }

  if (ctx.enableCache && ctx.cache) {
    return (await withOperatorCache(
      {
        operator: "semFilter",
        cache: ctx.cache as Cache<LotusTable<Row>>,
        options: options as unknown as Record<string, unknown>,
        input: table as LotusTable<Record<string, unknown>>,
      },
      run
    )) as LotusTable<Row>
  }

  return await run()
}
