import { describe, expect, it } from "vitest"
import { LotusContext } from "../src/context/lotus-context.js"
import { fromRows } from "../src/table/lotus-table.js"
import { MockLMProvider } from "../src/providers/mock-lm-provider.js"
import { semExtract } from "../src/ops/sem-extract.js"
import extractBasic from "./fixtures/extract-basic.json" with { type: "json" }

describe("semExtract parity", () => {
  it("matches extract-basic fixture", async () => {
    const fixture = extractBasic as {
      rows: Array<{ text: string; rating: number }>
      inputColumns: string[]
      outputSchema: Record<string, string | null>
      options: { extractQuotes: boolean }
      rawOutputs: string[]
      expectedRows: Array<{ text: string; rating: number; sentiment: string; emotion: string }>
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
    const result = await semExtract(table, {
      context: ctx,
      inputColumns: fixture.inputColumns,
      outputSchema: fixture.outputSchema,
      extractQuotes: fixture.options.extractQuotes,
    })
    expect(result.rows).toEqual(fixture.expectedRows)
  })
})
