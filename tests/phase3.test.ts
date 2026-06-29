import { describe, expect, it } from "vitest"
import { InMemoryCache } from "../src/cache/cache.js"
import { LotusContext } from "../src/context/lotus-context.js"
import { MockEmbeddingProvider } from "../src/providers/embedding-provider.js"
import { MockLMProvider } from "../src/providers/mock-lm-provider.js"
import { InMemoryVectorStore } from "../src/vector-store/vector-store.js"
import { fromRows } from "../src/table/lotus-table.js"
import { semIndex } from "../src/ops/sem-index.js"
import { semSearch } from "../src/ops/sem-search.js"
import { semAgg } from "../src/ops/sem-agg.js"
import { semClusterBy } from "../src/ops/sem-cluster-by.js"
import { LazyTable } from "../src/plan/lazy-table.js"

describe("Phase 3 — retrieval and aggregation", () => {
  it("semIndex embeds a column and semSearch returns top-K matches", async () => {
    const embeddings = new MockEmbeddingProvider()
    const vectorStore = new InMemoryVectorStore()
    const ctx = new LotusContext({
      lm: new MockLMProvider({ fallback: "" }),
      embeddings,
      vectorStore,
    })
    const table = fromRows([
      { title: "Machine learning tutorial" },
      { title: "Data science guide" },
      { title: "Python basics" },
    ])

    const indexed = await semIndex(table, "title", { context: ctx })
    const result = await semSearch(indexed, "title", "AI", { context: ctx, k: 2, returnScores: true })

    expect(result.rows).toHaveLength(2)
    expect(result.rows.map((r) => r.title)).toContain("Machine learning tutorial")
    expect(result.rows.some((r) => typeof r._sim_score === "number")).toBe(true)
  })

  it("semSearch uses the vectorStore attached by semIndex", async () => {
    const embeddings = new MockEmbeddingProvider()
    const vectorStore = new InMemoryVectorStore()
    const ctx = new LotusContext({
      lm: new MockLMProvider({ fallback: "" }),
      embeddings,
    })
    const table = fromRows([
      { title: "Machine learning tutorial" },
      { title: "Data science guide" },
    ])

    const indexed = await semIndex(table, "title", { context: ctx, vectorStore })
    const result = await semSearch(indexed, "title", "AI", { context: ctx, k: 1 })

    expect(result.rows).toHaveLength(1)
    expect(result.rows[0].title).toBe("Machine learning tutorial")
  })

  it("semAgg aggregates documents into a single answer", async () => {
    const ctx = new LotusContext({
      lm: new MockLMProvider({ fallback: "Summary" }),
    })
    const table = fromRows([
      { text: "Doc one content" },
      { text: "Doc two content" },
    ])

    const result = await semAgg(table, "Summarize the key points", { context: ctx })
    expect(result.rows).toHaveLength(1)
    expect(result.rows[0]._agg).toBe("Summary")
  })

  it("LazyTable can build a retrieval + aggregation plan", async () => {
    const embeddings = new MockEmbeddingProvider()
    const vectorStore = new InMemoryVectorStore()
    const ctx = new LotusContext({
      lm: new MockLMProvider({ fallback: "Aggregate" }),
      embeddings,
      vectorStore,
    })
    const input = fromRows([
      { title: "Machine learning tutorial", text: "ML content" },
      { title: "Data science guide", text: "DS content" },
      { title: "Python basics", text: "Python content" },
    ])

    const lt = new LazyTable()
      .semIndex("title")
      .semSearch("title", "AI", { k: 2 })
      .semAgg("Summarize the top results", { column: "text" })

    const result = await lt.execute(input, { context: ctx })
    expect(result.rows).toHaveLength(1)
    expect(result.rows[0]._agg).toBe("Aggregate")
  })

  it("semAgg caches repeated aggregations", async () => {
    const lm = new MockLMProvider({ fallback: "Summary" })
    const cache = new InMemoryCache()
    const ctx = new LotusContext({ lm, cache, enableCache: true })
    const table = fromRows([{ text: "A" }, { text: "B" }])

    await semAgg(table, "Summarize", { context: ctx })
    expect(lm.calls).toHaveLength(1)

    await semAgg(table, "Summarize", { context: ctx })
    expect(lm.calls).toHaveLength(1)
  })

  it("semClusterBy assigns cluster IDs to rows", async () => {
    const embeddings = new MockEmbeddingProvider()
    const ctx = new LotusContext({
      lm: new MockLMProvider({ fallback: "" }),
      embeddings,
    })
    const table = fromRows([
      { text: "Apple" },
      { text: "Banana" },
      { text: "Car" },
    ])

    const result = await semClusterBy(table, "text", { context: ctx, ncentroids: 2 })

    expect(result.rows).toHaveLength(3)
    expect(result.rows.map((r) => r._cluster)).toContain(0)
    expect(result.rows.map((r) => r._cluster)).toContain(1)
  })
})
