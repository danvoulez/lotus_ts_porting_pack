import { describe, expect, it } from "vitest"
import { OpenAIProvider } from "../src/providers/openai-provider.js"

function makeMockFetch(response: Response): typeof fetch {
  return (async () => response) as typeof fetch
}

function makeJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  })
}

describe("OpenAIProvider", () => {
  it("calls the chat completions endpoint with the correct body", async () => {
    let capturedBody: Record<string, unknown> | undefined
    let capturedUrl: string | undefined

    const mockFetch = (async (url: RequestInfo | URL, init?: RequestInit) => {
      capturedUrl = url.toString()
      capturedBody = JSON.parse(init?.body as string)
      return makeJsonResponse({
        id: "chatcmpl-test",
        object: "chat.completion",
        created: 0,
        model: "gpt-4o-mini",
        choices: [
          {
            index: 0,
            message: { role: "assistant", content: "True" },
            finish_reason: "stop",
          },
        ],
        usage: {
          prompt_tokens: 10,
          completion_tokens: 1,
          total_tokens: 11,
        },
      })
    }) as typeof fetch

    const provider = new OpenAIProvider({
      model: "gpt-4o-mini",
      apiKey: "sk-test",
      fetch: mockFetch,
    })

    const results = await provider.completeBatch(
      [
        {
          messages: [
            { role: "system", content: "Answer True or False." },
            { role: "user", content: "Is this a test?" },
          ],
        },
      ],
      { maxTokens: 8 }
    )

    expect(capturedUrl).toBe("https://api.openai.com/v1/chat/completions")
    expect(capturedBody).toMatchObject({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: "Answer True or False." },
        { role: "user", content: "Is this a test?" },
      ],
      temperature: 0,
      max_completion_tokens: 8,
    })
    expect(results).toHaveLength(1)
    expect(results[0].text).toBe("True")
    expect(results[0].usage).toEqual({
      promptTokens: 10,
      completionTokens: 1,
      totalTokens: 11,
    })
  })

  it("requests json_object when responseFormat is json", async () => {
    let capturedBody: Record<string, unknown> | undefined

    const mockFetch = (async (_url: RequestInfo | URL, init?: RequestInit) => {
      capturedBody = JSON.parse(init?.body as string)
      return makeJsonResponse({
        id: "chatcmpl-test",
        object: "chat.completion",
        created: 0,
        model: "gpt-4o-mini",
        choices: [
          {
            index: 0,
            message: { role: "assistant", content: "{}" },
            finish_reason: "stop",
          },
        ],
        usage: {
          prompt_tokens: 5,
          completion_tokens: 1,
          total_tokens: 6,
        },
      })
    }) as typeof fetch

    const provider = new OpenAIProvider({ fetch: mockFetch })
    await provider.completeBatch(
      [
        {
          messages: [{ role: "user", content: "Extract." }],
          responseFormat: "json",
        },
      ],
      { maxTokens: 64 }
    )

    expect(capturedBody?.response_format).toEqual({ type: "json_object" })
  })

  it("returns refusal as text when content is null", async () => {
    const mockFetch = makeMockFetch(
      makeJsonResponse({
        id: "chatcmpl-test",
        object: "chat.completion",
        created: 0,
        model: "gpt-4o-mini",
        choices: [
          {
            index: 0,
            message: { role: "assistant", content: null, refusal: "Refused" },
            finish_reason: "stop",
          },
        ],
        usage: {
          prompt_tokens: 5,
          completion_tokens: 1,
          total_tokens: 6,
        },
      })
    )

    const provider = new OpenAIProvider({ fetch: mockFetch })
    const results = await provider.completeBatch([{ messages: [{ role: "user", content: "Hi" }] }])
    expect(results[0].text).toBe("Refused")
  })

  it("throws on API error", async () => {
    const mockFetch = makeMockFetch(
      makeJsonResponse({ error: { message: "Bad request" } }, 400)
    )

    const provider = new OpenAIProvider({ fetch: mockFetch })
    await expect(
      provider.completeBatch([{ messages: [{ role: "user", content: "Hi" }] }])
    ).rejects.toThrow("OpenAI request failed (400)")
  })

  it("deduplicates identical requests to reduce HTTP calls", async () => {
    let callCount = 0

    const mockFetch = (async () => {
      callCount++
      return makeJsonResponse({
        id: "chatcmpl-test",
        object: "chat.completion",
        created: 0,
        model: "gpt-4o-mini",
        choices: [
          {
            index: 0,
            message: { role: "assistant", content: "True" },
            finish_reason: "stop",
          },
        ],
        usage: {
          prompt_tokens: 10,
          completion_tokens: 1,
          total_tokens: 11,
        },
      })
    }) as typeof fetch

    const provider = new OpenAIProvider({ fetch: mockFetch })
    const results = await provider.completeBatch([
      { messages: [{ role: "user", content: "Same" }] },
      { messages: [{ role: "user", content: "Different" }] },
      { messages: [{ role: "user", content: "Same" }] },
    ])

    expect(callCount).toBe(2)
    expect(results).toHaveLength(3)
    expect(results[0].text).toBe("True")
    expect(results[1].text).toBe("True")
    expect(results[2].text).toBe("True")
  })
})
