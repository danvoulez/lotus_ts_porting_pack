import type { Cache } from "../cache/cache.js"
import type { LotusContext } from "../context/lotus-context.js"
import type { LotusTable } from "../table/lotus-table.js"
import { completeBatchWithUsage } from "../usage/record-usage.js"
import { filterPostprocess } from "./postprocessors.js"
import { mergePrefixedRows } from "./join-columns.js"
import { withOperatorCache } from "../cache/operator-cache.js"

export interface SemJoinOptions {
  context?: LotusContext
  leftColumn?: string
  rightColumn?: string
  leftSuffix?: string
  rightSuffix?: string
  default?: boolean
  outputTokens?: [string, string]
}

function formatRow(row: Record<string, unknown>, column: string, label: string): string {
  const value = row[column]
  return `[${label}]: ${value}`
}

function buildJoinPrompt(leftRow: Record<string, unknown>, rightRow: Record<string, unknown>, leftColumn: string, rightColumn: string, instruction: string): string {
  return `${formatRow(leftRow, leftColumn, leftColumn)}\n${formatRow(rightRow, rightColumn, rightColumn)}\n\n${instruction}`
}

export async function semJoin<LeftRow extends Record<string, unknown>, RightRow extends Record<string, unknown>>(
  left: LotusTable<LeftRow>,
  right: LotusTable<RightRow>,
  instruction: string,
  options: SemJoinOptions = {}
): Promise<LotusTable<LeftRow & Record<string, unknown>>> {
  const ctx = options.context
  if (!ctx) throw new Error("SemJoin requires LotusContext")

  const run = async (): Promise<LotusTable<LeftRow & Record<string, unknown>>> => {
    const leftColumn = options.leftColumn ?? "left"
    const rightColumn = options.rightColumn ?? "right"
    const leftSuffix = options.leftSuffix ?? "_l"
    const rightSuffix = options.rightSuffix ?? "_r"
    const defaultValue = options.default ?? true
    const outputTokens = options.outputTokens ?? ["True", "False"]

    const requests: Array<{ messages: Array<{ role: "user"; content: string }> }> = []
    const pairs: Array<{ leftIndex: number; rightIndex: number }> = []
    for (let i = 0; i < left.rows.length; i++) {
      for (let j = 0; j < right.rows.length; j++) {
        requests.push({
          messages: [
            {
              role: "user",
              content: buildJoinPrompt(left.rows[i], right.rows[j], leftColumn, rightColumn, instruction),
            },
          ],
        })
        pairs.push({ leftIndex: i, rightIndex: j })
      }
    }

    const outputs = await completeBatchWithUsage(ctx, ctx.lm, requests, { maxTokens: 8 })
    const parsed = filterPostprocess(
      outputs.map((x) => x.text),
      defaultValue,
      outputTokens
    )

    const joinedRows: Array<LeftRow & Record<string, unknown>> = []
    const joinedRowMeta = []
    for (let i = 0; i < parsed.outputs.length; i++) {
      if (!parsed.outputs[i]) continue
      const pair = pairs[i]
      const merged = mergePrefixedRows(
        left.rows[pair.leftIndex],
        leftSuffix,
        right.rows[pair.rightIndex],
        rightSuffix
      )
      joinedRows.push(merged as LeftRow & Record<string, unknown>)
      joinedRowMeta.push({
        rowId: `${left.rowMeta[pair.leftIndex].rowId}:${right.rowMeta[pair.rightIndex].rowId}`,
        sourceIndex: pair.leftIndex,
      })
    }

    return {
      rows: joinedRows,
      rowMeta: joinedRowMeta,
      attrs: { ...left.attrs },
    }
  }

  if (ctx.enableCache && ctx.cache) {
    return (await withOperatorCache(
      {
        operator: "semJoin",
        cache: ctx.cache as Cache<LotusTable<LeftRow & Record<string, unknown>>>,
        options: options as unknown as Record<string, unknown>,
        input: left as LotusTable<Record<string, unknown>>,
        computeKey: async (keyInput) => {
          const { createHash } = await import("node:crypto")
          const payload = {
            operator: keyInput.operator,
            left: keyInput.table,
            right: right as LotusTable<Record<string, unknown>>,
            options: keyInput.options,
          }
          return createHash("sha256").update(JSON.stringify(payload)).digest("hex")
        },
      },
      run
    )) as LotusTable<LeftRow & Record<string, unknown>>
  }

  return await run()
}
