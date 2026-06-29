import { describe, expect, it } from "vitest"
import { parseCols } from "../src/langex/parse-cols.js"
import langexBasic from "./fixtures/langex-basic.json" with { type: "json" }

describe("parseCols parity", () => {
  it("extracts column references from a langex", () => {
    for (const test of langexBasic.expressions) {
      expect(parseCols(test.text)).toEqual(test.expected)
    }
  })

  it("throws when no column references are present", () => {
    expect(() => parseCols("No columns here")).toThrow(
      "Language expression contains no parameterized columns"
    )
  })
})
