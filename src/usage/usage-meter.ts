export interface UsageSnapshot {
  promptTokens: number
  completionTokens: number
  totalTokens: number
  calls: number
}

export class UsageMeter {
  private promptTokens = 0
  private completionTokens = 0
  private totalTokens = 0
  private calls = 0

  record(usage: UsageSnapshot): void {
    this.promptTokens += usage.promptTokens
    this.completionTokens += usage.completionTokens
    this.totalTokens += usage.totalTokens
    this.calls += usage.calls
  }

  snapshot(): UsageSnapshot {
    return {
      promptTokens: this.promptTokens,
      completionTokens: this.completionTokens,
      totalTokens: this.totalTokens,
      calls: this.calls,
    }
  }

  reset(): void {
    this.promptTokens = 0
    this.completionTokens = 0
    this.totalTokens = 0
    this.calls = 0
  }
}
