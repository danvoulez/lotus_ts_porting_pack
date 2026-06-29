import { describe, expect, it } from "vitest"
import { InMemoryCache } from "../src/cache/cache.js"
import { LotusContext } from "../src/context/lotus-context.js"
import { LazyTable } from "../src/plan/lazy-table.js"
import { pushPredicates } from "../src/plan/optimizer.js"
import { fromRows } from "../src/table/lotus-table.js"
import { MockLMProvider } from "../src/providers/mock-lm-provider.js"

describe("LazyTable", () => {
  it("builds a plan of semantic operators", () => {
    const lt = new LazyTable()
      .semFilter("The {title} is small")
      .semMap("Summarize {title}", { outputColumn: "summary" })

    expect(lt.plan.nodes).toHaveLength(3)
    expect(lt.plan.nodes[0].kind).toBe("source")
    expect(lt.plan.nodes[1].kind).toBe("sem_filter")
    expect(lt.plan.nodes[2].kind).toBe("sem_map")
  })

  it("executes a filter then map pipeline", async () => {
    const provider = new MockLMProvider({
      rules: [
        {
          match: () => true,
          response: (_messages, index) => (index === 0 ? "True" : "False"),
        },
      ],
    })
    const ctx = new LotusContext({ lm: provider })
    const input = fromRows([
      { title: "Fix typo" },
      { title: "Refactor auth" },
    ])

    const result = await new LazyTable()
      .semFilter("The {title} is small")
      .semMap("Summarize {title}", { outputColumn: "summary" })
      .execute(input, { context: ctx, optimize: false })

    expect(result.rows).toEqual([{ title: "Fix typo", summary: "True" }])
  })

  it("executes a pandas filter before semantic filter", async () => {
    const provider = new MockLMProvider({
      rules: [
        {
          match: () => true,
          response: (_messages, index) => (index === 0 ? "True" : "False"),
        },
      ],
    })
    const ctx = new LotusContext({ lm: provider })
    const input = fromRows([
      { title: "Fix typo", flagged: true },
      { title: "Refactor auth", flagged: false },
      { title: "Add docs", flagged: true },
    ])

    const result = await new LazyTable()
      .semFilter("The {title} is small")
      .filter((row) => row.flagged === true)
      .execute(input, { context: ctx, optimize: false })

    expect(provider.calls[0]).toHaveLength(3) // filter ran on all 3 rows
    expect(result.rows).toHaveLength(1)
    expect(result.rows[0].title).toBe("Fix typo")
  })

  it("predicate pushdown moves pandas filter before sem_filter", async () => {
    const provider = new MockLMProvider({
      rules: [
        {
          match: () => true,
          response: (_messages, index) => (index === 0 ? "True" : "False"),
        },
      ],
    })
    const ctx = new LotusContext({ lm: provider, cache: new InMemoryCache(), enableCache: true })
    const input = fromRows([
      { title: "Fix typo", flagged: true },
      { title: "Refactor auth", flagged: false },
      { title: "Add docs", flagged: true },
    ])

    const result = await new LazyTable()
      .semFilter("The {title} is small")
      .filter((row) => row.flagged === true)
      .execute(input, { context: ctx, optimize: true })

    // After pushdown, only flagged rows go to sem_filter.
    expect(provider.calls[0]).toHaveLength(2)
    expect(result.rows).toHaveLength(1)
    expect(result.rows[0].title).toBe("Fix typo")
  })

  it("pushPredicates only bubbles past sem_filter nodes", () => {
    const nodes = [
      { kind: "source" as const, id: "s1" },
      { kind: "sem_filter" as const, id: "f1", langex: "{x} is small", options: {} },
      { kind: "sem_filter" as const, id: "f2", langex: "{x} is old", options: {} },
      { kind: "pandas_filter" as const, id: "p1", predicate: () => true },
      { kind: "sem_map" as const, id: "m1", langex: "{x}", options: {} },
    ]
    const optimized = pushPredicates(nodes)
    expect(optimized.map((n) => n.kind)).toEqual([
      "source",
      "pandas_filter",
      "sem_filter",
      "sem_filter",
      "sem_map",
    ])
  })

  it("reuses cached operator results when execute is called twice", async () => {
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
    const input = fromRows([{ title: "Fix typo" }, { title: "Refactor auth" }])

    const lt = new LazyTable().semFilter("The {title} is small")
    await lt.execute(input, { context: ctx })
    expect(provider.calls).toHaveLength(1)

    await lt.execute(input, { context: ctx })
    expect(provider.calls).toHaveLength(1) // cached
  })

  it("does not use cached result when input rows change", async () => {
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
    const input1 = fromRows([{ title: "Fix typo" }, { title: "Refactor auth" }])
    const input2 = fromRows([{ title: "Add docs" }, { title: "Migrate db" }])

    const lt = new LazyTable().semFilter("The {title} is small")
    await lt.execute(input1, { context: ctx })
    expect(provider.calls).toHaveLength(1)

    await lt.execute(input2, { context: ctx })
    expect(provider.calls).toHaveLength(2)
  })
})
