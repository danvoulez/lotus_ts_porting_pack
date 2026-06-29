import type { LotusContext } from "../context/lotus-context.js"
import type { LotusTable } from "../table/lotus-table.js"
import type { ReasoningStrategy } from "../types/core.js"
import type { Cache } from "../cache/cache.js"
import { withOperatorCache } from "../cache/operator-cache.js"
import { validateCols } from "../langex/parse-cols.js"
import { completeBatchWithUsage } from "../usage/record-usage.js"
import { compileMapPrompt, type MapExample } from "./prompt-compiler.js"
import { mapPostprocess } from "./postprocessors.js"

export interface SemMapOptions {
  context?: LotusContext
  outputColumn?: string
  systemPrompt?: string | null
  examples?: MapExample[]
  strategy?: ReasoningStrategy | null
  maxTokens?: number
  returnRawOutputs?: boolean
  returnExplanations?: boolean
}

export async function semMap<Row extends Record<string, unknown>>(
  table: LotusTable<Row>,
  langex: string,
  options: SemMapOptions = {}
): Promise<LotusTable<Row & Record<string, string>>> {
  const ctx = options.context
  if (!ctx) throw new Error("SemMap requires LotusContext")
  if (table.rows.length === 0) return { ...table } as LotusTable<Row & Record<string, string>>

  const run = async () => {
    const cols = validateCols(langex, Object.keys(table.rows[0] ?? {}))
    const outputColumn = options.outputColumn ?? "_map"

    const requests = table.rows.map((row) => ({
      messages: compileMapPrompt(row, cols, langex, {
        examples: options.examples,
        strategy: options.strategy,
        systemPrompt: options.systemPrompt,
      }),
    }))

    const outputs = await completeBatchWithUsage(ctx, ctx.lm, requests, { maxTokens: options.maxTokens ?? 64 })
    const parsed = mapPostprocess(outputs.map((x) => x.text))

    const newRows = table.rows.map((row, i) => ({
      ...row,
      [outputColumn]: parsed.outputs[i] ?? "",
    })) as Array<Row & Record<string, string>>

    return {
      rows: newRows,
      rowMeta: table.rowMeta.slice(),
      attrs: { ...table.attrs },
    }
  }

  if (ctx.enableCache && ctx.cache) {
    return (await withOperatorCache(
      {
        operator: "semMap",
        cache: ctx.cache as Cache<LotusTable<Row & Record<string, string>>>,
        options: options as unknown as Record<string, unknown>,
        input: table as LotusTable<Record<string, unknown>>,
      },
      run
    )) as LotusTable<Row & Record<string, string>>
  }

  return await run()
}
