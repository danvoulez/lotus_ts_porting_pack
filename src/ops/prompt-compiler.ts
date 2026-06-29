import type { ChatMessage } from "../providers/lm-provider.js"
import type { ReasoningStrategy } from "../types/core.js"

export interface RowLike {
  [key: string]: unknown
}

function formatRowText(row: RowLike, cols: string[]): string {
  return cols.map((c) => `[${capitalize(c)}]: «${String(row[c] ?? "")}»\n`).join("")
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export function buildContext(row: RowLike, cols: string[]): string {
  return formatRowText(row, cols)
}

export function nle2str(nle: string, cols: string[]): string {
  const replacements: Record<string, string> = {}
  for (const col of cols) {
    replacements[col] = capitalize(col)
  }
  return nle.replace(/\{(\w+)\}/g, (_match, col) => replacements[col] ?? `{${col}}`)
}

export function userMessageFormatter(context: string, instructionTag?: string): ChatMessage {
  const tag = instructionTag === undefined ? "None" : instructionTag
  return { role: "user", content: `Context:\n${context}\n\n${tag}` }
}

export function answerOnlyFormatter(answer: string): string {
  return `Answer: ${answer}`
}

export function nonCoTFormatter(answerInstructions: string): string {
  const answer = `<Your answer here. ${answerInstructions}>`
  return `Use the following format to provide your answer:\n            ${answerOnlyFormatter(answer)}\n            `
}

export function coTFormatter(reasoning: string, answer: string): string {
  return `Reasoning:\n${reasoning}\n\nAnswer: ${answer}`
}

export function coTPromptFormatter(reasoningInstructions = "", answerInstructions = ""): string {
  const reasoning = `<Your reasoning here. ${reasoningInstructions}>`
  const answer = `<Your answer here. ${answerInstructions}>`
  return `Let's think step by step. Use the following format to provide your answer:\n        ${coTFormatter(
    reasoning,
    answer
  )}\n        `
}

export interface FilterExample {
  row: RowLike
  answer: boolean
  reasoning?: string
}

export function compileFilterPrompt(
  row: RowLike,
  cols: string[],
  langex: string,
  options: {
    default?: boolean
    examples?: FilterExample[]
    strategy?: ReasoningStrategy | null
    reasoningInstructions?: string
    systemPrompt?: string | null
    outputTokens?: [string, string]
  } = {}
): ChatMessage[] {
  const positiveToken = options.outputTokens?.[0] ?? "True"
  const negativeToken = options.outputTokens?.[1] ?? "False"
  const answerInstructions = `The answer should be either ${positiveToken} or ${negativeToken}`

  const defaultSystemPrompt =
    "The user will provide a claim and some relevant context.\n    Your job is to determine whether the claim is true for the given context.\n     "
  let systemPrompt = options.systemPrompt ?? defaultSystemPrompt

  if (options.strategy === "cot" || options.strategy === "zs_cot") {
    systemPrompt += coTPromptFormatter(options.reasoningInstructions ?? "", answerInstructions)
  } else if (!options.systemPrompt) {
    systemPrompt += nonCoTFormatter(answerInstructions)
  }

  const messages: ChatMessage[] = [{ role: "system", content: systemPrompt }]
  const formattedLangex = nle2str(langex, cols)

  if (options.examples) {
    for (const ex of options.examples) {
      const exAnswer = ex.answer ? positiveToken : negativeToken
      const exContent =
        options.strategy === "cot" || options.strategy === "zs_cot"
          ? ex.reasoning
            ? coTFormatter(ex.reasoning, exAnswer)
            : coTFormatter("Reasoning omitted", exAnswer)
          : answerOnlyFormatter(exAnswer)

      messages.push(
        userMessageFormatter(buildContext(ex.row, cols), `Claim: ${formattedLangex}`),
        { role: "assistant", content: exContent }
      )
    }
  }

  messages.push(userMessageFormatter(buildContext(row, cols), `Claim: ${formattedLangex}`))
  return messages
}

export interface MapExample {
  row: RowLike
  answer: string
  reasoning?: string
}

export function compileMapPrompt(
  row: RowLike,
  cols: string[],
  langex: string,
  options: {
    examples?: MapExample[]
    strategy?: ReasoningStrategy | null
    systemPrompt?: string | null
  } = {}
): ChatMessage[] {
  const defaultSystemPrompt =
    "The user will provide an instruction and some relevant context.\nYour job is to answer the user's instruction given the context."
  let systemPrompt = options.systemPrompt ?? defaultSystemPrompt
  const formattedLangex = nle2str(langex, cols)

  if (options.strategy === "zs_cot") {
    systemPrompt +=
      'First give your reasoning. Then you MUST end your output with "Answer: your answer"'
  }

  const messages: ChatMessage[] = [{ role: "system", content: systemPrompt }]

  if (options.examples) {
    for (const ex of options.examples) {
      if (options.strategy === "cot" || options.strategy === "zs_cot") {
        messages.push(
          userMessageFormatter(buildContext(ex.row, cols), `Instruction: ${formattedLangex}`),
          { role: "assistant", content: coTFormatter(ex.reasoning ?? "Reasoning omitted", ex.answer) }
        )
      } else {
        messages.push(
          userMessageFormatter(buildContext(ex.row, cols), `Instruction: ${formattedLangex}`),
          { role: "assistant", content: ex.answer }
        )
      }
    }
  }

  messages.push(userMessageFormatter(buildContext(row, cols), `Instruction: ${formattedLangex}`))
  return messages
}

export interface ExtractSchema {
  [outputColumn: string]: string | null
}

function pythonDictString(obj: Record<string, string>): string {
  const entries = Object.entries(obj).map(([k, v]) => `'${k}': '${v}'`).join(", ")
  return `{${entries}}`
}

export function compileExtractPrompt(
  row: RowLike,
  cols: string[],
  outputSchema: ExtractSchema,
  options: {
    extractQuotes?: boolean
    strategy?: ReasoningStrategy | null
  } = {}
): ChatMessage[] {
  const outputColNames = Object.keys(outputSchema)
  const outputColsWithDesc: Record<string, string> = {}
  for (const [col, desc] of Object.entries(outputSchema)) {
    outputColsWithDesc[col] = desc ?? col
  }

  const allFields = [...outputColNames]
  const quoteFields: string[] = []
  if (options.extractQuotes) {
    for (const col of outputColNames) {
      quoteFields.push(`${col}_quote`)
    }
    allFields.push(...quoteFields)
  }

  const fieldsStr = allFields.join(", ")

  let coTInstruction = ""
  if (options.strategy === "cot" || options.strategy === "zs_cot") {
    const reasoningInstructions = "Think through each extraction step by step."
    const answerInstructions = `Provide the JSON response with fields: ${fieldsStr}`
    coTInstruction = "\n" + coTPromptFormatter(reasoningInstructions, answerInstructions)
  }

  let systemPrompt: string
  if (options.extractQuotes) {
    systemPrompt =
      "The user will provide the columns that need to be extracted and some relevant context.\n" +
      "Your job is to extract these columns and provide only a concise value for each field and the corresponding full quote for each field.\n" +
      `Here is a description of each field: ${pythonDictString(outputColsWithDesc)}\n` +
      `The response should be valid JSON format with the following fields: ${fieldsStr}.${coTInstruction}\n`
  } else {
    systemPrompt =
      "The user will provide the columns that need to be extracted and some relevant context.\n" +
      "Your job is to extract these columns and provide only a concise value for each field.\n" +
      `Here is a description of each field: ${pythonDictString(outputColsWithDesc)}\n` +
      `The response should be valid JSON format with the following fields: ${fieldsStr}.${coTInstruction}\n`
  }

  return [{ role: "system", content: systemPrompt }, userMessageFormatter(buildContext(row, cols))]
}
