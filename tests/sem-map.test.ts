import { describe, expect, it } from "vitest"
import { LotusContext } from "../src/context/lotus-context.js"
import { fromRows } from "../src/table/lotus-table.js"
import { MockLMProvider } from "../src/providers/mock-lm-provider.js"
import { semMap } from "../src/ops/sem-map.js"
import mapBasic from "./fixtures/map-basic.json" with { type: "json" }

describe("semMap parity", () => {
  it("matches map-basic fixture", async () => {
    const fixture = mapBasic as {
      rows: Array<{ document: string }>
      langex: string
      options: { outputColumn: string }
      rawOutputs: string[]
      expectedRows: Array<{ document: string; sentiment: string }>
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
    const result = await semMap(table, fixture.langex, {
      context: ctx,
      outputColumn: fixture.options.outputColumn,
    })
    expect(result.rows).toEqual(fixture.expectedRows)
  })
})
