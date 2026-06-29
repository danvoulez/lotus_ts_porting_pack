import { describe, expect, it } from "vitest"
import { LotusContext } from "../src/context/lotus-context.js"
import type { UsageLimit } from "../src/types/core.js"
import { MockLMProvider } from "../src/providers/mock-lm-provider.js"
import { UsageMeter } from "../src/usage/usage-meter.js"
import { fromRows } from "../src/table/lotus-table.js"
import { semFilter } from "../src/ops/sem-filter.js"
import { semMap } from "../src/ops/sem-map.js"
import { semExtract } from "../src/ops/sem-extract.js"
import { semJoin } from "../src/ops/sem-join.js"
import { semAgg } from "../src/ops/sem-agg.js"
import { LazyTable } from "../src/plan/lazy-table.js"

describe("Phase 5 — advanced execution and optimizers", () => {
  it("records usage in the context usage meter", async () => {
    const provider = new MockLMProvider({
      rules: [{ match: () => true, response: () => "True" }],
      tokenCount: 10,
    })
    const usage = new UsageMeter()
    const ctx = new LotusContext({ lm: provider, usageMeter: usage })
    const table = fromRows([{ title: "A" }, { title: "B" }])

    await semFilter(table, "The {title} is small", { context: ctx })

    const snapshot = usage.snapshot()
    expect(snapshot.calls).toBe(2)
    expect(snapshot.totalTokens).toBeGreaterThan(0)
  })

  it("safe mode throws when estimated cost exceeds token limit", async () => {
    const provider = new MockLMProvider({
      rules: [{ match: () => true, response: () => "True" }],
    })
    const usage = new UsageMeter()
    const limits: UsageLimit = { totalTokensLimit: 1 }
    const ctx = new LotusContext({ lm: provider, usageMeter: usage, limits })
    const table = fromRows([{ title: "A" }, { title: "B" }])

    await expect(
      semFilter(table, "The {title} is small", { context: ctx, safeMode: true })
    ).rejects.toThrow("exceeds limit")
  })

  it("cascade filter uses helper and oracle", async () => {
    const oracle = new MockLMProvider({
      rules: [
        { match: (messages) => messages[0].content.includes("Item: A"), response: () => "True" },
        { match: () => true, response: () => "False" },
      ],
    })
    const helper = new MockLMProvider({
      rules: [
        { match: (messages) => messages[0].content.includes("Item: A"), response: () => "0.95" },
        { match: (messages) => messages[0].content.includes("Item: B"), response: () => "0.5" },
        { match: () => true, response: () => "0.05" },
      ],
    })
    const ctx = new LotusContext({ lm: oracle, helperLm: helper })
    const table = fromRows([{ title: "A" }, { title: "B" }, { title: "C" }])

    const result = await semFilter(table, "The {title} is small", {
      context: ctx,
      cascadeArgs: {},
    })

    // A is helper high-confidence True, C is helper low-confidence False, B goes to oracle.
    expect(result.rows.map((r) => r.title)).toEqual(["A"])
    expect(helper.calls.length).toBe(1)
    expect(oracle.calls.length).toBe(1)
  })

  it("GEPA optimizer rewrites a sem_filter instruction while preserving column refs", async () => {
    const lm = new MockLMProvider({
      fallback: "Keep rows where the {title} is concise",
    })
    const ctx = new LotusContext({ lm })
    const lt = new LazyTable().semFilter("The {title} is small")
    const optimized = await lt.optimize(ctx)

    const filterNode = optimized.plan.nodes[1]
    expect(filterNode.kind).toBe("sem_filter")
    if (filterNode.kind === "sem_filter") {
      expect(filterNode.langex).not.toBe("The {title} is small")
      expect(filterNode.langex).toContain("{title}")
    }
  })

  it("execute with optimize false skips predicate pushdown", async () => {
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

    await new LazyTable()
      .semFilter("The {title} is small")
      .filter((row) => row.flagged === true)
      .execute(input, { context: ctx, optimize: false })

    expect(provider.calls[0]).toHaveLength(3)
  })

  it("records usage for every LM-based operator", async () => {
    const provider = new MockLMProvider({
      rules: [{ match: () => true, response: () => "True" }],
      tokenCount: 10,
    })
    const usage = new UsageMeter()
    const ctx = new LotusContext({ lm: provider, usageMeter: usage })
    const table = fromRows([{ title: "A" }, { title: "B" }])

    await semMap(table, "Summarize the {title}", { context: ctx, outputColumn: "summary" })
    expect(usage.snapshot().totalTokens).toBeGreaterThan(0)
    usage.reset()

    await semExtract(table, { context: ctx, outputSchema: { label: "string" } })
    expect(usage.snapshot().totalTokens).toBeGreaterThan(0)
    usage.reset()

    await semJoin(table, table, "Are they related?", { context: ctx })
    expect(usage.snapshot().totalTokens).toBeGreaterThan(0)
    usage.reset()

    await semAgg(table, "Combine the titles", { context: ctx })
    expect(usage.snapshot().totalTokens).toBeGreaterThan(0)
  })
})
