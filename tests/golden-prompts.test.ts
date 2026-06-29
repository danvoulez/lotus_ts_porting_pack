import { describe, expect, it } from "vitest"
import {
  compileFilterPrompt,
  compileMapPrompt,
  compileExtractPrompt,
} from "../src/ops/prompt-compiler.js"
import filterBasic from "./fixtures/golden/filter-basic.json" with { type: "json" }
import filterWithExamples from "./fixtures/golden/filter-with-examples.json" with { type: "json" }
import filterCoT from "./fixtures/golden/filter-cot.json" with { type: "json" }
import mapBasic from "./fixtures/golden/map-basic.json" with { type: "json" }
import mapZsCoT from "./fixtures/golden/map-zs-cot.json" with { type: "json" }
import extractBasic from "./fixtures/golden/extract-basic.json" with { type: "json" }

function normalizeWhitespace(s: string): string {
  return s.replace(/\s+/g, " ").trim()
}

function expectMessagesMatch(
  generated: Array<{ role: string; content: string }>,
  golden: Array<{ role: string; content: string }>
) {
  expect(generated).toHaveLength(golden.length)
  for (let i = 0; i < generated.length; i++) {
    expect(generated[i].role).toBe(golden[i].role)
    expect(generated[i].content).toBe(golden[i].content)
  }
}

describe("golden prompt parity", () => {
  it("filter-basic matches Python", () => {
    const fixture = filterBasic as {
      rows: Array<{ title: string }>
      langex: string
      messages: Array<Array<{ role: string; content: string }>>
    }
    for (let i = 0; i < fixture.rows.length; i++) {
      const generated = compileFilterPrompt(fixture.rows[i], ["title"], fixture.langex)
      expectMessagesMatch(generated, fixture.messages[i])
    }
  })

  it("filter-with-examples matches Python", () => {
    const fixture = filterWithExamples as unknown as {
      rows: Array<{ title: string }>
      langex: string
      examples: Array<{ title: string; Answer: boolean }>
      messages: Array<Array<{ role: string; content: string }>>
    }
    const examples = fixture.examples.map((ex) => ({
      row: { title: ex.title },
      answer: ex.Answer,
    }))
    for (let i = 0; i < fixture.rows.length; i++) {
      const generated = compileFilterPrompt(fixture.rows[i], ["title"], fixture.langex, {
        examples,
      })
      expectMessagesMatch(generated, fixture.messages[i])
    }
  })

  it("filter-cot matches Python", () => {
    const fixture = filterCoT as {
      rows: Array<{ title: string }>
      langex: string
      options: { strategy: string }
      messages: Array<Array<{ role: string; content: string }>>
    }
    for (let i = 0; i < fixture.rows.length; i++) {
      const generated = compileFilterPrompt(fixture.rows[i], ["title"], fixture.langex, {
        strategy: fixture.options.strategy as "cot",
      })
      expectMessagesMatch(generated, fixture.messages[i])
    }
  })

  it("map-basic matches Python", () => {
    const fixture = mapBasic as {
      rows: Array<{ document: string }>
      langex: string
      messages: Array<Array<{ role: string; content: string }>>
    }
    for (let i = 0; i < fixture.rows.length; i++) {
      const generated = compileMapPrompt(fixture.rows[i], ["document"], fixture.langex)
      expectMessagesMatch(generated, fixture.messages[i])
    }
  })

  it("map-zs-cot matches Python", () => {
    const fixture = mapZsCoT as {
      rows: Array<{ document: string }>
      langex: string
      options: { strategy: string }
      messages: Array<Array<{ role: string; content: string }>>
    }
    for (let i = 0; i < fixture.rows.length; i++) {
      const generated = compileMapPrompt(fixture.rows[i], ["document"], fixture.langex, {
        strategy: fixture.options.strategy as "zs_cot",
      })
      expectMessagesMatch(generated, fixture.messages[i])
    }
  })

  it("extract-basic matches Python", () => {
    const fixture = extractBasic as {
      rows: Array<{ text: string; rating: number }>
      inputColumns: string[]
      outputSchema: Record<string, string | null>
      messages: Array<Array<{ role: string; content: string }>>
    }
    for (let i = 0; i < fixture.rows.length; i++) {
      const generated = compileExtractPrompt(
        fixture.rows[i],
        fixture.inputColumns,
        fixture.outputSchema,
        { extractQuotes: false }
      )
      expectMessagesMatch(generated, fixture.messages[i])
    }
  })
})
