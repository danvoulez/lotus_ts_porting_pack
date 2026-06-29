import { describe, expect, it } from "vitest"
import { LotusContext } from "../src/context/lotus-context.js"
import { fromRows } from "../src/table/lotus-table.js"
import { MockLMProvider } from "../src/providers/mock-lm-provider.js"
import { semFilter } from "../src/ops/sem-filter.js"
import filterBasic from "./fixtures/filter-basic.json" with { type: "json" }
import filterDefault from "./fixtures/filter-default.json" with { type: "json" }

describe("semFilter parity", () => {
  it("matches filter-basic fixture", async () => {
    const fixture = filterBasic as {
      rows: Array<{ title: string }>
      langex: string
      options: { default: boolean }
      rawOutputs: string[]
      expectedRows: Array<{ title: string }>
    }
    const provider = new MockLMProvider({
      rules: [
        {
          match: () => true,
          response: (_messages, index: number) => fixture.rawOutputs[index] ?? "",
        },
      ],
    })
    const ctx = new LotusContext({ lm: provider })
    const table = fromRows(fixture.rows)
    const result = await semFilter(table, fixture.langex, { context: ctx })
    expect(result.rows).toEqual(fixture.expectedRows)
  })

  it("matches filter-default fixture with default=true", async () => {
    const fixture = filterDefault as unknown as {
      rows: Array<{ title: string }>
      langex: string
      options: { default: boolean; outputTokens: [string, string] }
      rawOutputs: string[]
      expectedRows: Array<{ title: string }>
    }
    const provider = new MockLMProvider({
      rules: [
        {
          match: () => true,
          response: (_messages, index: number) => fixture.rawOutputs[index] ?? "",
        },
      ],
    })
    const ctx = new LotusContext({ lm: provider })
    const table = fromRows(fixture.rows)
    const result = await semFilter(table, fixture.langex, {
      context: ctx,
      default: fixture.options.default,
      outputTokens: fixture.options.outputTokens,
    })
    expect(result.rows).toEqual(fixture.expectedRows)
  })
})
