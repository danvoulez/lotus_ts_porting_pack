import { describe, expect, it } from "vitest"
import { LotusContext } from "../src/context/lotus-context.js"
import { MockLMProvider } from "../src/providers/mock-lm-provider.js"

describe("LotusContext", () => {
  it("returns the current context from AsyncLocalStorage", async () => {
    const provider = new MockLMProvider()
    const ctx = new LotusContext({ lm: provider })

    expect(LotusContext.current()).toBeUndefined()

    await LotusContext.run(ctx, async () => {
      expect(LotusContext.current()).toBe(ctx)
      expect(LotusContext.current()?.lm).toBe(provider)
    })

    expect(LotusContext.current()).toBeUndefined()
  })

  it("isolates nested overrides", async () => {
    const providerA = new MockLMProvider({ model: "model-a" })
    const providerB = new MockLMProvider({ model: "model-b" })
    const ctxA = new LotusContext({ lm: providerA })
    const ctxB = new LotusContext({ lm: providerB })

    await LotusContext.run(ctxA, async () => {
      expect(LotusContext.current()?.lm.model).toBe("model-a")

      await LotusContext.run(ctxB, async () => {
        expect(LotusContext.current()?.lm.model).toBe("model-b")
      })

      expect(LotusContext.current()?.lm.model).toBe("model-a")
    })
  })

  it("require returns the explicit context or falls back to current", () => {
    const explicit = new LotusContext({ lm: new MockLMProvider({ model: "explicit" }) })
    expect(LotusContext.require(explicit).lm.model).toBe("explicit")

    expect(() => LotusContext.require()).toThrow("LotusContext is required")
  })
})
