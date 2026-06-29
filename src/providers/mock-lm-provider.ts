import type { ChatMessage, ChatRequest, LMCallOptions, LMProvider, LMProviderCapabilities, LMProviderResponse } from "./lm-provider.js"

export type MockResponse = string | ((messages: ChatMessage[], index: number) => string)

export interface MockRule {
  match: string | RegExp | ((messages: ChatMessage[]) => boolean)
  response: MockResponse
}

export interface MockLMProviderOptions {
  model?: string
  fallback?: MockResponse
  rules?: MockRule[]
  tokenCount?: number | ((messages: ChatMessage[] | string) => number)
}

export class MockLMProvider implements LMProvider {
  readonly model: string
  readonly capabilities: LMProviderCapabilities = {
    batch: true,
    logprobs: false,
    jsonMode: true,
    structuredOutput: false,
    tokenCounting: true,
  }

  readonly calls: ChatRequest[][] = []
  private rules: MockRule[]
  private fallback: MockResponse
  private tokenCount: number | ((messages: ChatMessage[] | string) => number)

  constructor(options: MockLMProviderOptions = {}) {
    this.model = options.model ?? "mock-lm"
    this.rules = options.rules ?? []
    this.fallback = options.fallback ?? ""
    this.tokenCount = options.tokenCount ?? 0
  }

  async completeBatch(requests: ChatRequest[], _options?: LMCallOptions): Promise<LMProviderResponse[]> {
    this.calls.push(requests)
    return requests.map((req, index) => {
      const text = this.resolve(req.messages, index)
      return {
        text,
        usage: {
          promptTokens: this.countTokens(req.messages),
          completionTokens: this.countTokens(text),
          totalTokens: this.countTokens(req.messages) + this.countTokens(text),
        },
      }
    })
  }

  countTokens(input: ChatMessage[] | string): number {
    if (typeof this.tokenCount === "number") return this.tokenCount
    return this.tokenCount(input)
  }

  private resolve(messages: ChatMessage[], index: number): string {
    const joined = messages.map((m) => m.content).join("\n")
    for (const rule of this.rules) {
      const matches =
        typeof rule.match === "string"
          ? joined.includes(rule.match)
          : rule.match instanceof RegExp
            ? rule.match.test(joined)
            : rule.match(messages)
      if (matches) {
        return typeof rule.response === "function" ? rule.response(messages, index) : rule.response
      }
    }
    return typeof this.fallback === "function" ? this.fallback(messages, index) : this.fallback
  }
}
