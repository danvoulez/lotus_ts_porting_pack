import type { LotusContext } from "../context/lotus-context.js"
import type { LotusTable } from "../table/lotus-table.js"
import type { ReasoningStrategy } from "../types/core.js"
import type { Cache } from "../cache/cache.js"
import { withOperatorCache } from "../cache/operator-cache.js"
import { completeBatchWithUsage } from "../usage/record-usage.js"
import { compileExtractPrompt, type ExtractSchema } from "./prompt-compiler.js"
import { extractPostprocess } from "./postprocessors.js"

export interface SemExtractOptions {
  context?: LotusContext
  inputColumns?: string[]
  outputSchema: ExtractSchema
  extractQuotes?: boolean
  strategy?: ReasoningStrategy | null
  maxTokens?: number
  returnRawOutputs?: boolean
  returnExplanations?: boolean
}

export async function semExtract<Row extends Record<string, unknown>>(
  table: LotusTable<Row>,
  options: SemExtractOptions
): Promise<LotusTable<Row & Record<string, string | null>>> {
  const ctx = options.context
  if (!ctx) throw new Error("SemExtract requires LotusContext")
  if (table.rows.length === 0) return { ...table } as LotusTable<Row & Record<string, string | null>>

  const run = async () => {
    const outputColNames = Object.keys(options.outputSchema)
    const inputColumns =
      options.inputColumns ??
      (table.rows[0] ? Object.keys(table.rows[0]).filter((c) => !outputColNames.includes(c)) : [])
    const availableCols = new Set(Object.keys(table.rows[0] ?? {}))
    const missing = inputColumns.filter((c) => !availableCols.has(c))
    if (missing.length) throw new Error(`Missing input columns: ${missing.join(", ")}`)

    const requests = table.rows.map((row) => ({
      messages: compileExtractPrompt(row, inputColumns, options.outputSchema, {
        extractQuotes: options.extractQuotes,
        strategy: options.strategy,
      }),
      responseFormat: options.strategy === "cot" || options.strategy === "zs_cot" ? "text" : "json",
    }))

    const outputs = await completeBatchWithUsage(ctx, ctx.lm, requests, { maxTokens: options.maxTokens ?? 128 })
    const parsed = extractPostprocess(outputs.map((x) => x.text), outputColNames)

    const newRows = table.rows.map((row, i) => {
      const extracted = parsed.outputs[i] ?? {}
      const additions: Record<string, string | null> = {}
      for (const col of outputColNames) {
        additions[col] = extracted[col] ?? null
      }
      return { ...row, ...additions } as Row & Record<string, string | null>
    })

    return {
      rows: newRows,
      rowMeta: table.rowMeta.slice(),
      attrs: { ...table.attrs },
    }
  }

  if (ctx.enableCache && ctx.cache) {
    return (await withOperatorCache(
      {
        operator: "semExtract",
        cache: ctx.cache as Cache<LotusTable<Row & Record<string, string | null>>>,
        options: options as unknown as Record<string, unknown>,
        input: table as LotusTable<Record<string, unknown>>,
      },
      run
    )) as LotusTable<Row & Record<string, string | null>>
  }

  return await run()
}
