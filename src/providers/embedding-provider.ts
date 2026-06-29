export interface EmbeddingProvider {
  readonly model: string
  readonly dimensions: number
  embed(texts: string[]): Promise<number[][]>
}

export interface MockEmbeddingProviderOptions {
  model?: string
  dimensions?: number
  embed?: (texts: string[]) => number[][]
}

export class MockEmbeddingProvider implements EmbeddingProvider {
  readonly model: string
  readonly dimensions: number
  private impl: (texts: string[]) => number[][]

  constructor(options: MockEmbeddingProviderOptions = {}) {
    this.model = options.model ?? "mock-embeddings"
    this.dimensions = options.dimensions ?? 4
    this.impl =
      options.embed ??
      ((texts) =>
        texts.map((text) => {
          // Deterministic simple embedding based on character codes.
          const vec = new Array(this.dimensions).fill(0)
          for (let i = 0; i < text.length; i++) {
            vec[i % this.dimensions] += text.charCodeAt(i)
          }
          // Normalize to unit length.
          const norm = Math.sqrt(vec.reduce((sum, v) => sum + v * v, 0)) || 1
          return vec.map((v) => v / norm)
        }))
  }

  async embed(texts: string[]): Promise<number[][]> {
    return this.impl(texts)
  }
}
