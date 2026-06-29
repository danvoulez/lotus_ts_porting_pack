export interface VectorRecord {
  id: string
  vector: number[]
  payload: Record<string, unknown>
}

export interface VectorSearchResult {
  id: string
  score: number
  payload: Record<string, unknown>
}

export interface VectorStore {
  add(records: VectorRecord[]): Promise<void>
  search(query: number[], k: number): Promise<VectorSearchResult[]>
  reset(): Promise<void>
}

export interface InMemoryVectorStoreOptions {
  metric?: "cosine" | "dot" | "euclidean"
}

export class InMemoryVectorStore implements VectorStore {
  private records: VectorRecord[] = []
  private metric: "cosine" | "dot" | "euclidean"

  constructor(options: InMemoryVectorStoreOptions = {}) {
    this.metric = options.metric ?? "cosine"
  }

  async add(records: VectorRecord[]): Promise<void> {
    this.records.push(...records)
  }

  async search(query: number[], k: number): Promise<VectorSearchResult[]> {
    const scored = this.records.map((record) => ({
      record,
      score: this.score(query, record.vector),
    }))
    scored.sort((a, b) => b.score - a.score)
    return scored.slice(0, k).map((item) => ({
      id: item.record.id,
      score: item.score,
      payload: item.record.payload,
    }))
  }

  async reset(): Promise<void> {
    this.records = []
  }

  private score(a: number[], b: number[]): number {
    switch (this.metric) {
      case "cosine":
        return cosineSimilarity(a, b)
      case "dot":
        return dotProduct(a, b)
      case "euclidean":
        return -euclideanDistance(a, b)
    }
  }
}

export function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0
  let normA = 0
  let normB = 0
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]
    normA += a[i] * a[i]
    normB += b[i] * b[i]
  }
  return dot / (Math.sqrt(normA) * Math.sqrt(normB) + 1e-10)
}

export function dotProduct(a: number[], b: number[]): number {
  let sum = 0
  for (let i = 0; i < a.length; i++) {
    sum += a[i] * b[i]
  }
  return sum
}

export function euclideanDistance(a: number[], b: number[]): number {
  let sum = 0
  for (let i = 0; i < a.length; i++) {
    const diff = a[i] - b[i]
    sum += diff * diff
  }
  return Math.sqrt(sum)
}
