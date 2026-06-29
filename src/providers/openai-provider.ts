import type {
  ChatMessage,
  ChatRequest,
  LMCallOptions,
  LMProvider,
  LMProviderCapabilities,
  LMProviderResponse,
} from "./lm-provider.js"

export interface OpenAIProviderOptions {
  model?: string
  apiKey?: string
  baseUrl?: string
  organization?: string
  project?: string
  timeout?: number
  maxRetries?: number
  fetch?: typeof fetch
}

interface OpenAICompletionResponse {
  id: string
  object: string
  created: number
  model: string
  choices: Array<{
    index: number
    message: {
      role: string
      content: string | null
      refusal?: string | null
    }
    finish_reason: string | null
    logprobs?: unknown
  }>
  usage?: {
    prompt_tokens: number
    completion_tokens: number
    total_tokens: number
    prompt_tokens_details?: { cached_tokens?: number }
    completion_tokens_details?: { reasoning_tokens?: number }
  }
  system_fingerprint?: string
}

export class OpenAIProvider implements LMProvider {
  readonly model: string
  readonly capabilities: LMProviderCapabilities = {
    batch: true,
    logprobs: true,
    jsonMode: true,
    structuredOutput: false,
    tokenCounting: false,
  }

  private apiKey: string | undefined
  private baseUrl: string
  private organization: string | undefined
  private project: string | undefined
  private timeout: number
  private maxRetries: number
  private fetchImpl: typeof fetch

  constructor(options: OpenAIProviderOptions = {}) {
    this.model = options.model ?? "gpt-4o-mini"
    this.apiKey = options.apiKey ?? process.env.OPENAI_API_KEY
    this.baseUrl = options.baseUrl ?? "https://api.openai.com/v1"
    this.organization = options.organization
    this.project = options.project
    this.timeout = options.timeout ?? 120000
    this.maxRetries = options.maxRetries ?? 2
    this.fetchImpl = options.fetch ?? fetch
  }

  async completeBatch(requests: ChatRequest[], options: LMCallOptions = {}): Promise<LMProviderResponse[]> {
    // Dedupe identical requests to avoid redundant HTTP calls.
    const groups = new Map<string, { request: ChatRequest; indices: number[] }>()
    for (let i = 0; i < requests.length; i++) {
      const key = JSON.stringify({ messages: requests[i].messages, responseFormat: requests[i].responseFormat })
      const existing = groups.get(key)
      if (existing) {
        existing.indices.push(i)
      } else {
        groups.set(key, { request: requests[i], indices: [i] })
      }
    }

    const results = Array<LMProviderResponse>(requests.length)
    const uniqueEntries = Array.from(groups.values())
    const uniqueResponses = await Promise.all(
      uniqueEntries.map((entry) => this.completeOne(entry.request, options))
    )

    for (let i = 0; i < uniqueEntries.length; i++) {
      for (const index of uniqueEntries[i].indices) {
        results[index] = uniqueResponses[i]
      }
    }

    return results
  }

  private async completeOne(request: ChatRequest, options: LMCallOptions): Promise<LMProviderResponse> {
    const body = this.buildRequestBody(request, options)
    const response = await this.fetchWithRetry(`${this.baseUrl}/chat/completions`, {
      method: "POST",
      headers: this.buildHeaders(),
      body: JSON.stringify(body),
    })

    if (!response.ok) {
      const text = await response.text()
      throw new Error(`OpenAI request failed (${response.status}): ${text}`)
    }

    const json = (await response.json()) as OpenAICompletionResponse
    const choice = json.choices[0]
    if (!choice) {
      throw new Error("OpenAI response contained no choices")
    }

    const content = choice.message.content ?? choice.message.refusal ?? ""
    return {
      text: content,
      logprobs: choice.logprobs,
      usage: json.usage
        ? {
            promptTokens: json.usage.prompt_tokens,
            completionTokens: json.usage.completion_tokens,
            totalTokens: json.usage.total_tokens,
          }
        : undefined,
    }
  }

  countTokens(input: ChatMessage[] | string): number {
    // Fallback token counter until a proper tokenizer is integrated.
    if (typeof input === "string") {
      return input.split(/\s+/).filter(Boolean).length
    }
    return input.reduce((sum, m) => sum + m.content.split(/\s+/).filter(Boolean).length, 0)
  }

  private buildRequestBody(request: ChatRequest, options: LMCallOptions): Record<string, unknown> {
    const body: Record<string, unknown> = {
      model: this.model,
      messages: request.messages,
      temperature: options.temperature ?? 0.0,
      max_completion_tokens: options.maxTokens ?? 512,
    }

    if (options.logprobs) {
      body.logprobs = true
      body.top_logprobs = 10
    }

    if (request.responseFormat === "json") {
      body.response_format = { type: "json_object" }
    }

    return body
  }

  private buildHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    }
    if (this.apiKey) {
      headers.Authorization = `Bearer ${this.apiKey}`
    }
    if (this.organization) {
      headers["OpenAI-Organization"] = this.organization
    }
    if (this.project) {
      headers["OpenAI-Project"] = this.project
    }
    return headers
  }

  private async fetchWithRetry(url: string, init: RequestInit, attempt = 0): Promise<Response> {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), this.timeout)

    try {
      const response = await this.fetchImpl(url, { ...init, signal: controller.signal })
      if (!response.ok && attempt < this.maxRetries && this.isRetryable(response.status)) {
        await this.delay(2 ** attempt * 1000)
        return this.fetchWithRetry(url, init, attempt + 1)
      }
      return response
    } catch (err) {
      if (attempt < this.maxRetries) {
        await this.delay(2 ** attempt * 1000)
        return this.fetchWithRetry(url, init, attempt + 1)
      }
      throw err
    } finally {
      clearTimeout(timeoutId)
    }
  }

  private isRetryable(status: number): boolean {
    return status === 429 || status === 500 || status === 502 || status === 503 || status === 504
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms))
  }
}
