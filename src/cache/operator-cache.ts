import type { Cache, OperatorCacheKeyInput } from "./cache.js"
import { computeOperatorCacheKey, excludeContext } from "./cache.js"

export interface OperatorCacheOptions<TInput, TOutput> {
  operator: string
  cache: Cache<TOutput>
  options: Record<string, unknown>
  input: TInput
  computeKey?: (input: OperatorCacheKeyInput) => Promise<string>
}

export async function withOperatorCache<TInput, TOutput>(
  options: OperatorCacheOptions<TInput, TOutput>,
  run: () => Promise<TOutput>
): Promise<TOutput> {
  const cache = options.cache
  const cacheableOptions = excludeContext(options.options)
  const keyInput: OperatorCacheKeyInput = {
    operator: options.operator,
    table: options.input as unknown as OperatorCacheKeyInput["table"],
    options: cacheableOptions,
  }
  const key = options.computeKey ? await options.computeKey(keyInput) : await computeOperatorCacheKey(keyInput)

  const cached = await cache.get(key)
  if (cached !== undefined) {
    return cached
  }

  const result = await run()
  await cache.set(key, result)
  return result
}
