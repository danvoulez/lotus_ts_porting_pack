import { describe, expect, it } from "vitest"
import { LotusContext } from "../src/context/lotus-context.js"
import { MockEmbeddingProvider } from "../src/providers/embedding-provider.js"
import { MockLMProvider } from "../src/providers/mock-lm-provider.js"
import { InMemoryVectorStore } from "../src/vector-store/vector-store.js"
import { fromRows } from "../src/table/lotus-table.js"
import { semIndex } from "../src/ops/sem-index.js"
import { semJoin } from "../src/ops/sem-join.js"
import { semSimJoin } from "../src/ops/sem-sim-join.js"
import { semTopK } from "../src/ops/sem-topk.js"
import { semDedup } from "../src/ops/sem-dedup.js"
import { LazyTable } from "../src/plan/lazy-table.js"

describe("Phase 4 — joins and top-k", () => {
  it("semJoin returns matching pairs via LLM filter", async () => {
    const lm = new MockLMProvider({
      rules: [
        {
          match: (messages) => messages[0].content.includes("Machine") && messages[0].content.includes("AI"),
          response: () => "True",
        },
        { match: () => true, response: () => "False" },
      ],
    })
    const ctx = new LotusContext({ lm })
    const left = fromRows([{ topic: "Machine learning" }, { topic: "Cooking" }])
    const right = fromRows([{ topic: "AI" }, { topic: "Statistics" }])

    const result = await semJoin(left, right, "Are these topics related?", {
      context: ctx,
      leftColumn: "topic",
      rightColumn: "topic",
      leftSuffix: "_l",
      rightSuffix: "_r",
    })

    expect(result.rows).toHaveLength(1)
    expect(result.rows[0].topic_l).toBe("Machine learning")
    expect(result.rows[0].topic_r).toBe("AI")
  })

  it("semSimJoin joins each left row with top-K similar right rows", async () => {
    const embeddings = new MockEmbeddingProvider()
    const articleStore = new InMemoryVectorStore()
    const categoryStore = new InMemoryVectorStore()
    const ctx = new LotusContext({
      lm: new MockLMProvider({ fallback: "" }),
      embeddings,
      vectorStore: articleStore,
    })
    const articles = fromRows([
      { article: "Machine learning tutorial" },
      { article: "Data science guide" },
      { article: "Python basics" },
    ])
    const categories = fromRows([
      { category: "Computer Science" },
      { category: "AI" },
      { category: "Cooking" },
    ])

    const indexedArticles = await semIndex(articles, "article", { context: ctx })
    const indexedCategories = await semIndex(categories, "category", {
      context: ctx,
      vectorStore: categoryStore,
    })

    const result = await semSimJoin(indexedArticles, indexedCategories, 1, {
      context: ctx,
      leftColumn: "article",
      rightColumn: "category",
      rightSuffix: "",
      vectorStore: categoryStore,
    })

    expect(result.rows.length).toBeGreaterThan(0)
    expect(result.rows[0]).toHaveProperty("_scores")
  })

  it("semTopK returns top-K rows by vector similarity", async () => {
    const embeddings = new MockEmbeddingProvider()
    const vectorStore = new InMemoryVectorStore()
    const ctx = new LotusContext({
      lm: new MockLMProvider({ fallback: "" }),
      embeddings,
      vectorStore,
    })
    const table = fromRows([
      { text: "Machine learning tutorial" },
      { text: "Data science guide" },
      { text: "Python basics" },
    ])

    const indexed = await semIndex(table, "text", { context: ctx })
    const result = await semTopK(indexed, "AI", { context: ctx, column: "text", k: 2, returnScores: true })

    expect(result.rows).toHaveLength(2)
    expect(result.rows.some((r) => typeof r._sim_score === "number")).toBe(true)
  })

  it("semJoin resolves column-name collisions when both sides share the same suffix", async () => {
    const provider = new MockLMProvider({
      rules: [{ match: () => true, response: () => "True" }],
    })
    const ctx = new LotusContext({ lm: provider })
    const left = fromRows([{ id: 1, title: "left title" }])
    const right = fromRows([{ id: 2, title: "right title" }])

    const result = await semJoin(left, right, "related", { context: ctx, leftSuffix: "_r", rightSuffix: "_r" })

    expect(result.rows).toHaveLength(1)
    const row = result.rows[0] as Record<string, unknown>
    expect(row.id_r).toBe(1)
    expect(row.title_r).toBe("left title")
    expect(row.title_r_1).toBe("right title")
  })

  it("semSimJoin resolves column-name collisions when both sides share the same suffix", async () => {
    const embeddings = new MockEmbeddingProvider()
    const categoryStore = new InMemoryVectorStore()
    const ctx = new LotusContext({
      lm: new MockLMProvider({ fallback: "" }),
      embeddings,
    })
    const left = fromRows([{ category: "AI", score: 0.9 }])
    const right = fromRows([{ category: "AI", score: 0.8 }])

    const indexedRight = await semIndex(right, "category", { context: ctx, vectorStore: categoryStore })

    const result = await semSimJoin(left, indexedRight, 1, {
      context: ctx,
      leftColumn: "category",
      rightColumn: "category",
      leftSuffix: "_r",
      rightSuffix: "_r",
      scoreSuffix: "_sim",
      vectorStore: categoryStore,
    })

    expect(result.rows.length).toBeGreaterThan(0)
    const row = result.rows[0] as Record<string, unknown>
    expect(row.score_r).toBe(0.9)
    expect(row.score_r_1).toBe(0.8)
  })

  it("semDedup removes near-duplicate rows", async () => {
    const embeddings = new MockEmbeddingProvider()
    const vectorStore = new InMemoryVectorStore()
    const ctx = new LotusContext({
      lm: new MockLMProvider({ fallback: "" }),
      embeddings,
      vectorStore,
    })
    const table = fromRows([
      { text: "Machine learning tutorial" },
      { text: "Machine learning guide" },
      { text: "Cooking recipes" },
    ])

    const indexed = await semIndex(table, "text", { context: ctx })
    const result = await semDedup(indexed, { context: ctx, column: "text", threshold: 0.5 })

    expect(result.rows.length).toBeLessThan(3)
  })

  it("LazyTable builds a plan with join and top-k", async () => {
    const embeddings = new MockEmbeddingProvider()
    const vectorStore = new InMemoryVectorStore()
    const lm = new MockLMProvider({
      rules: [
        { match: (messages) => messages[0].content.includes("ML") && messages[0].content.includes("AI"), response: () => "True" },
        { match: () => true, response: () => "False" },
      ],
    })
    const ctx = new LotusContext({ lm, embeddings, vectorStore })
    const articles = fromRows([{ text: "ML tutorial" }])
    const categories = fromRows([{ text: "AI" }, { text: "Cooking" }])

    const lt = new LazyTable().semJoin(categories, "Are these related?", {
      leftColumn: "text",
      rightColumn: "text",
      leftSuffix: "_l",
      rightSuffix: "_r",
    })

    const result = await lt.execute(articles, { context: ctx })
    expect(result.rows).toHaveLength(1)
    expect(result.rows[0].text_l).toBe("ML tutorial")
    expect(result.rows[0].text_r).toBe("AI")
  })
})
