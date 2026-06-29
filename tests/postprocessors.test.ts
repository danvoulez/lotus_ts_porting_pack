import { describe, expect, it } from "vitest"
import { extractPostprocess, filterPostprocess, mapPostprocess } from "../src/ops/postprocessors.js"

describe("postprocessors", () => {
  it("filterPostprocess parses True/False", () => {
    const result = filterPostprocess(["True", "False", "true"], true)
    expect(result.outputs).toEqual([true, false, true])
    expect(result.explanations).toEqual([null, null, null])
  })

  it("filterPostprocess defaults on unparseable when tokens do not match", () => {
    const result = filterPostprocess(["maybe", "False"], true, ["Yes", "No"])
    expect(result.outputs).toEqual([true, true])
  })

  it("mapPostprocess trims raw outputs", () => {
    const result = mapPostprocess(["  Positive  ", "Negative"])
    expect(result.outputs).toEqual(["Positive", "Negative"])
  })

  it("extractPostprocess parses JSON", () => {
    const result = extractPostprocess(["{\"a\": 1, \"b\": \"two\"}"], ["a", "b"])
    expect(result.outputs).toEqual([{ a: "1", b: "two" }])
  })

  it("extractPostprocess returns null for missing keys", () => {
    const result = extractPostprocess(["{\"a\": 1}"], ["a", "b"])
    expect(result.outputs).toEqual([{ a: "1", b: null }])
  })

  it("extractPostprocess returns null on invalid JSON", () => {
    const result = extractPostprocess(["not json"], ["a"])
    expect(result.outputs).toEqual([{ a: null }])
  })
})
