import type { Cache } from "../cache/cache.js"
import type { LotusContext } from "../context/lotus-context.js"
import type { LotusTable } from "../table/lotus-table.js"
import { completeBatchWithUsage } from "../usage/record-usage.js"
import { withOperatorCache } from "../cache/operator-cache.js"

export type LongContextStrategy = "truncate" | "chunk"

export interface SemAggOptions {
  context?: LotusContext
  column?: string
  maxTokens?: number
  strategy?: LongContextStrategy
  maxCtxLen?: number
  outputColumn?: string
  responseFormat?: "json" | "text"
}

export interface SemanticAggOutput {
  outputs: string[]
}

export interface SemAggResult extends Record<string, unknown> {
  _agg: string
}

const LEAF_TEMPLATE = (instruction: string) =>
  "Your job is to provide an answer to the user's instruction given the context below from multiple documents.\n" +
  "Remember that your job is to answer the user's instruction by combining all relevant information from all provided documents, into a single coherent answer.\n" +
  "Do NOT copy the format of the sources! Instead output your answer in a coherent, well-structured manner that best answers the user instruction.\n" +
  "You have limited space to provide your answer, so be concise and to the point.\n\n---\n\n" +
  "Follow the following format.\n\nContext: relevant facts from multiple documents\n\n" +
  "Instruction: the instruction provided by the user\n\nAnswer: Write your answer\n\n---\n\n" +
  `Context: {{docs_str}}\n\nInstruction: ${instruction}\n\nAnswer:\n`

const NODE_TEMPLATE = (instruction: string) =>
  "Your job is to provide an answer to the user's instruction given the context below from multiple sources.\n" +
  "Remember that your job is to answer the user's instruction by combining all relevant information from all provided sources, into a single coherent answer.\n" +
  "Do NOT copy the format of the sources, instead output your answer in a coherent, well-structured manner that best answers the user instruction.\n" +
  "You have limited space to provide your answer, so be concise and to the point.\n\n---\n\n" +
  "Follow the following format.\n\nContext: relevant facts from multiple sources\n\n" +
  "Instruction: the instruction provided by the user\n\nAnswer: Write your answer\n\n---\n\n" +
  `Context: {{docs_str}}\n\nInstruction: ${instruction}\n\nAnswer:\n`

function formatDoc(doc: string, index: number, level: number): string {
  const label = level === 0 ? "Document" : "Source"
  return `\n\t${label} ${index + 1}: ${doc}`
}

function countTokensApprox(text: string): number {
  return text.split(/\s+/).filter(Boolean).length
}

async function countTokens(ctx: LotusContext, text: string): Promise<number> {
  const result = ctx.lm.countTokens?.(text)
  if (result === undefined) return countTokensApprox(text)
  return await result
}

async function chunkDocs(
  docs: string[],
  ctx: LotusContext,
  instruction: string,
  level: number,
  maxCtxLen: number,
  maxTokens: number,
  strategy: LongContextStrategy
): Promise<string[][]> {
  const template = level === 0 ? LEAF_TEMPLATE(instruction) : NODE_TEMPLATE(instruction)
  const overhead = await countTokens(ctx, template.replace("{{docs_str}}", ""))
  const budget = maxCtxLen - maxTokens - overhead

  if (budget <= 0) {
    throw new Error("Context budget too small for aggregation")
  }

  const batches: string[][] = []
  let current: string[] = []
  let currentTokens = 0

  for (const doc of docs) {
    const formatted = formatDoc(doc, current.length, level)
    const tokens = await countTokens(ctx, formatted)

    if (strategy === "truncate" && tokens > budget) {
      // Skip documents that don't fit individually under truncate.
      continue
    }

    if (currentTokens + tokens > budget && current.length > 0) {
      batches.push(current)
      current = []
      currentTokens = 0
    }

    current.push(doc)
    currentTokens += tokens
  }

  if (current.length > 0) {
    batches.push(current)
  }

  return batches
}

async function aggregateBatch(
  docs: string[],
  ctx: LotusContext,
  instruction: string,
  level: number,
  maxTokens: number,
  responseFormat?: "json" | "text"
): Promise<string> {
  const template = level === 0 ? LEAF_TEMPLATE(instruction) : NODE_TEMPLATE(instruction)
  const docsStr = docs.map((doc, i) => formatDoc(doc, i, level)).join("")
  const prompt = template.replace("{{docs_str}}", docsStr)

  const result = await completeBatchWithUsage(
    ctx,
    ctx.lm,
    [
      {
        messages: [{ role: "user", content: prompt }],
        responseFormat: responseFormat === "json" ? "json" : "text",
      },
    ],
    { maxTokens }
  )
  return result[0]?.text ?? ""
}

export async function semAgg(
  table: LotusTable<Record<string, unknown>>,
  instruction: string,
  options: SemAggOptions = {}
): Promise<LotusTable<SemAggResult>> {
  const ctx = options.context
  if (!ctx) throw new Error("SemAgg requires LotusContext")

  const run = async (): Promise<LotusTable<SemAggResult>> => {
    const outputColumn = options.outputColumn ?? "_agg"
    const column = options.column ?? "text"
    const maxTokens = options.maxTokens ?? 512
    const maxCtxLen = options.maxCtxLen ?? 8192
    const strategy = options.strategy ?? "chunk"
    const responseFormat = options.responseFormat ?? "text"

    let docs = table.rows.map((row) => String(row[column] ?? ""))
    let level = 0
    let output: string | undefined

    while (docs.length > 1 || output === undefined) {
      if (docs.length === 0) {
        output = ""
        break
      }

      const batches = await chunkDocs(docs, ctx, instruction, level, maxCtxLen, maxTokens, strategy)
      if (batches.length === 1 && batches[0].length === docs.length) {
        output = await aggregateBatch(batches[0], ctx, instruction, level, maxTokens, responseFormat)
        break
      }

      const summaries: string[] = []
      for (const batch of batches) {
        summaries.push(await aggregateBatch(batch, ctx, instruction, level, maxTokens, responseFormat))
      }
      docs = summaries
      level++
    }

    return {
      rows: [{ [outputColumn]: output ?? "" } as SemAggResult],
      rowMeta: [{ rowId: "agg", sourceIndex: -1 }],
      attrs: { ...table.attrs },
    }
  }

  if (ctx.enableCache && ctx.cache) {
    return (await withOperatorCache(
      {
        operator: "semAgg",
        cache: ctx.cache as Cache<LotusTable<SemAggResult>>,
        options: options as unknown as Record<string, unknown>,
        input: table as LotusTable<Record<string, unknown>>,
      },
      run
    )) as LotusTable<SemAggResult>
  }

  return await run()
}
