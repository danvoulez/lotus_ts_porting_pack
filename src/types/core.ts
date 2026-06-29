export type ReasoningStrategy = "default" | "cot" | "zs_cot" | "few_shot"

export interface UsageRecord {
  promptTokens: number
  completionTokens: number
  totalTokens: number
  totalCost?: number
}

export interface UsageLimit {
  promptTokensLimit?: number
  completionTokensLimit?: number
  totalTokensLimit?: number
  totalCostLimit?: number
  maxCallsLimit?: number
}

export interface LMOutput {
  outputs: string[]
  logprobs?: unknown
  stats?: UsageRecord
}

export interface SemanticFilterOutput {
  rawOutputs: string[]
  outputs: boolean[]
  explanations: Array<string | null>
}

export interface SemanticFilterPostprocessOutput {
  rawOutputs: string[]
  outputs: boolean[]
  explanations: Array<string | null>
}

export interface SemanticMapOutput {
  rawOutputs: string[]
  outputs: string[]
  explanations: Array<string | null>
}

export interface SemanticMapPostprocessOutput {
  rawOutputs: string[]
  outputs: string[]
  explanations: Array<string | null>
}

export interface SemanticExtractOutput {
  rawOutputs: string[]
  outputs: Array<Record<string, string | null>>
  explanations: Array<string | null>
}

export interface SemanticExtractPostprocessOutput {
  rawOutputs: string[]
  outputs: Array<Record<string, string | null>>
  explanations: Array<string | null>
}
