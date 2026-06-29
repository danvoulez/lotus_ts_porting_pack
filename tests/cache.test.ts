import { describe, expect, it } from "vitest"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { canonicalJson, computeOperatorCacheKey, InMemoryCache } from "../src/cache/cache.js"
import { withOperatorCache } from "../src/cache/operator-cache.js"
import { FileSystemCache } from "../src/cache/file-system-cache.js"
import { LotusContext } from "../src/context/lotus-context.js"
import { fromRows } from "../src/table/lotus-table.js"
import { MockLMProvider } from "../src/providers/mock-lm-provider.js"
import { semFilter } from "../src/ops/sem-filter.js"

describe("operator cache", () => {
  it("canonicalJson is deterministic", () => {
    const a = canonicalJson({ b: 1, a: 2, c: [3, 1, 2] })
    const b = canonicalJson({ c: [3, 1, 2], a: 2, b: 1 })
    expect(a).toBe(b)
  })

  it("computeOperatorCacheKey is stable for identical inputs", async () => {
    const table = fromRows([{ title: "Fix typo" }, { title: "Refactor auth" }])
    const options = { default: true, outputTokens: ["True", "False"] as [string, string] }
    const keyA = await computeOperatorCacheKey({ operator: "semFilter", table, options })
    const keyB = await computeOperatorCacheKey({ operator: "semFilter", table, options })
    expect(keyA).toBe(keyB)
  })

  it("computeOperatorCacheKey changes when rows change", async () => {
    const tableA = fromRows([{ title: "Fix typo" }])
    const tableB = fromRows([{ title: "Refactor auth" }])
    const options = { default: true }
    const keyA = await computeOperatorCacheKey({ operator: "semFilter", table: tableA, options })
    const keyB = await computeOperatorCacheKey({ operator: "semFilter", table: tableB, options })
    expect(keyA).not.toBe(keyB)
  })

  it("computeOperatorCacheKey changes when options change", async () => {
    const table = fromRows([{ title: "Fix typo" }])
    const keyA = await computeOperatorCacheKey({ operator: "semFilter", table, options: { default: true } })
    const keyB = await computeOperatorCacheKey({ operator: "semFilter", table, options: { default: false } })
    expect(keyA).not.toBe(keyB)
  })

  it("withOperatorCache skips the run function on cache hit", async () => {
    const cache = new InMemoryCache<string>()
    const key = "stable-key"

    let runs = 0
    const result = await withOperatorCache(
      {
        operator: "test",
        cache,
        options: {},
        input: fromRows([{ x: 1 }]),
        computeKey: async () => key,
      },
      async () => {
        runs++
        return "computed"
      }
    )
    expect(result).toBe("computed")
    expect(runs).toBe(1)

    const cached = await withOperatorCache(
      {
        operator: "test",
        cache,
        options: {},
        input: fromRows([{ x: 2 }]), // different input, same overridden key
        computeKey: async () => key,
      },
      async () => {
        runs++
        return "recomputed"
      }
    )
    expect(cached).toBe("computed")
    expect(runs).toBe(1)
  })

  it("semFilter uses the operator cache when enabled", async () => {
    const provider = new MockLMProvider({
      rules: [
        {
          match: () => true,
          response: (_messages, index) => (index === 0 ? "True" : "False"),
        },
      ],
    })
    const cache = new InMemoryCache()
    const ctx = new LotusContext({ lm: provider, cache, enableCache: true })
    const table = fromRows([{ title: "Fix typo" }, { title: "Refactor auth" }])

    const result1 = await semFilter(table, "The {title} is small", { context: ctx })
    expect(result1.rows).toEqual([{ title: "Fix typo" }])
    expect(provider.calls).toHaveLength(1)

    const result2 = await semFilter(table, "The {title} is small", { context: ctx })
    expect(result2.rows).toEqual([{ title: "Fix typo" }])
    expect(provider.calls).toHaveLength(1) // no additional LM call
  })

  it("FileSystemCache persists and resets entries", async () => {
    const dir = await mkdtemp(join(tmpdir(), "lotus-cache-"))
    try {
      const cache = new FileSystemCache<string>({ directory: dir })
      await cache.set("key-a", "value-a")
      expect(await cache.get("key-a")).toBe("value-a")

      await cache.set("key-b", "value-b")
      await cache.reset()
      expect(await cache.get("key-a")).toBeUndefined()
      expect(await cache.get("key-b")).toBeUndefined()
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})
