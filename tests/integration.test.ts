import { describe, expect, it } from "vitest"
import { LotusContext } from "../src/context/lotus-context.js"
import { MockEmbeddingProvider } from "../src/providers/embedding-provider.js"
import { MockLMProvider } from "../src/providers/mock-lm-provider.js"
import { InMemoryVectorStore } from "../src/vector-store/vector-store.js"
import { fromRows } from "../src/table/lotus-table.js"
import { LazyTable } from "../src/plan/lazy-table.js"
import { semFilter } from "../src/ops/sem-filter.js"
import { semMap } from "../src/ops/sem-map.js"
import { semIndex } from "../src/ops/sem-index.js"

import { semClusterBy } from "../src/ops/sem-cluster-by.js"
import { semAgg } from "../src/ops/sem-agg.js"
import { InMemoryCache } from "../src/cache/cache.js"
import { FileSystemCache } from "../src/cache/file-system-cache.js"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

describe("Integration — full LOTUS pipeline", () => {
  it("runs a multi-stage pipeline end-to-end", async () => {
    const embeddings = new MockEmbeddingProvider()
    const vectorStore = new InMemoryVectorStore()
    const lm = new MockLMProvider({
      rules: [
        { match: (m) => m[m.length - 1].content.includes("[Category]: «food»"), response: () => "True" },
        { match: (m) => m[m.length - 1].content.includes("Summarize"), response: () => "Short" },
        { match: () => true, response: () => "False" },
      ],
    })
    const ctx = new LotusContext({ lm, embeddings, vectorStore })
    const table = fromRows([
      { title: "Apple pie", category: "food" },
      { title: "Banana bread", category: "food" },
      { title: "Cherry tart", category: "food" },
      { title: "Car engine", category: "machine" },
      { title: "Drone motor", category: "machine" },
    ])

    const indexed = await semIndex(table, "title", { context: ctx })
    const filtered = await semFilter(indexed, "The {category} is food", { context: ctx })
    const mapped = await semMap(filtered, "Summarize the {title}", { context: ctx, outputColumn: "summary" })
    const clustered = await semClusterBy(mapped, "title", { context: ctx, ncentroids: 2 })
    const aggregated = await semAgg(clustered, "What are the main topics?", { context: ctx, column: "title" })

    expect(filtered.rows).toHaveLength(3)
    expect(mapped.rows[0].summary).toBe("Short")
    expect(clustered.rows[0]._cluster).toBeDefined()
    expect(aggregated.rows[0]._agg).toBeTruthy()
  })

  it("uses a LazyTable plan with multiple operators", async () => {
    const embeddings = new MockEmbeddingProvider()
    const lm = new MockLMProvider({
      fallback: "True",
    })
    const ctx = new LotusContext({ lm, embeddings })
    const input = fromRows([
      { title: "Fix typo", flagged: true },
      { title: "Refactor auth", flagged: false },
      { title: "Add docs", flagged: true },
    ])

    const result = await new LazyTable()
      .filter((row) => row.flagged === true)
      .semMap("Summarize the {title}", { outputColumn: "summary" })
      .execute(input, { context: ctx })

    expect(result.rows).toHaveLength(2)
    expect(result.rows[0].summary).toBe("True")
  })

  it("persists operator cache across process boundaries via FileSystemCache", async () => {
    const dir = await mkdtemp(join(tmpdir(), "lotus-integration-"))
    try {
      const lm = new MockLMProvider({ fallback: "True" })
      const cache = new FileSystemCache({ directory: dir })
      const ctx = new LotusContext({ lm, cache, enableCache: true })
      const table = fromRows([{ title: "A" }, { title: "B" }])

      await semFilter(table, "The {title} is small", { context: ctx })
      expect(lm.calls).toHaveLength(1)

      // Simulate a fresh process by creating a new context pointing at the same directory.
      const ctx2 = new LotusContext({ lm, cache: new FileSystemCache({ directory: dir }), enableCache: true })
      await semFilter(table, "The {title} is small", { context: ctx2 })
      expect(lm.calls).toHaveLength(1) // cache hit
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})
