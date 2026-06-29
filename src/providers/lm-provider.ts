import type { UsageRecord } from "../types/core.js"

export interface ChatMessage {
  role: "system" | "user" | "assistant"
  content: string
}

export interface ChatRequest {
  messages: ChatMessage[]
  responseFormat?: "json" | "text" | unknown
}

export interface LMCallOptions {
  temperature?: number
  maxTokens?: number
  logprobs?: boolean
  outputTokens?: [string, string]
  responseFormat?: "json" | "text" | unknown
}

export interface LMProviderCapabilities {
  batch: boolean
  logprobs: boolean
  jsonMode: boolean
  structuredOutput: boolean
  tokenCounting: boolean
}

export interface LMProviderResponse {
  text: string
  logprobs?: unknown
  usage?: UsageRecord
}

export interface LMProvider {
  readonly model: string
  readonly capabilities: LMProviderCapabilities
  completeBatch(requests: ChatRequest[], options?: LMCallOptions): Promise<LMProviderResponse[]>
  countTokens?(messages: ChatMessage[] | string): Promise<number> | number
}
