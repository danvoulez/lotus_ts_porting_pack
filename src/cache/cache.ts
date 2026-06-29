import type { LotusTable } from "../table/lotus-table.js"

export interface Cache<T = unknown> {
  get(key: string): Promise<T | undefined>
  set(key: string, value: T): Promise<void>
  reset(): Promise<void>
}

export interface InMemoryCacheOptions {
  maxSize?: number
}

interface LRUNode<T> {
  key: string
  value: T
  prev: LRUNode<T>
  next: LRUNode<T>
}

export class InMemoryCache<T = unknown> implements Cache<T> {
  private map = new Map<string, LRUNode<T>>()
  private maxSize: number
  private head: LRUNode<T>
  private tail: LRUNode<T>

  constructor(options: InMemoryCacheOptions = {}) {
    this.maxSize = options.maxSize ?? 1024
    this.head = { key: "", value: undefined as T, prev: this as unknown as LRUNode<T>, next: this as unknown as LRUNode<T> }
    this.tail = this.head
    this.head.next = this.tail
    this.tail.prev = this.head
  }

  async get(key: string): Promise<T | undefined> {
    const node = this.map.get(key)
    if (!node) return undefined
    this.moveToTail(node)
    return node.value
  }

  async set(key: string, value: T): Promise<void> {
    const existing = this.map.get(key)
    if (existing) {
      existing.value = value
      this.moveToTail(existing)
      return
    }

    const node: LRUNode<T> = {
      key,
      value,
      prev: this.tail.prev,
      next: this.tail,
    }
    this.tail.prev.next = node
    this.tail.prev = node
    this.map.set(key, node)

    if (this.map.size > this.maxSize) {
      this.evictLRU()
    }
  }

  async reset(): Promise<void> {
    this.map.clear()
    this.head.next = this.tail
    this.tail.prev = this.head
  }

  private moveToTail(node: LRUNode<T>): void {
    node.prev.next = node.next
    node.next.prev = node.prev
    node.prev = this.tail.prev
    node.next = this.tail
    this.tail.prev.next = node
    this.tail.prev = node
  }

  private evictLRU(): void {
    const lru = this.head.next
    if (lru === this.tail) return
    this.head.next = lru.next
    lru.next.prev = this.head
    this.map.delete(lru.key)
  }
}

function sortKeysDeep(value: unknown): unknown {
  if (value === null || typeof value !== "object") return value
  if (Array.isArray(value)) return value.map(sortKeysDeep)
  const sorted = Object.keys(value)
    .sort()
    .reduce((acc, k) => {
      acc[k] = sortKeysDeep(value[k as keyof typeof value])
      return acc
    }, {} as Record<string, unknown>)
  return sorted
}

export function canonicalJson(value: unknown): string {
  return JSON.stringify(sortKeysDeep(value))
}

export interface OperatorCacheKeyInput {
  operator: string
  table: LotusTable<Record<string, unknown>>
  options: Record<string, unknown>
}

export async function computeOperatorCacheKey(input: OperatorCacheKeyInput): Promise<string> {
  const { createHash } = await import("node:crypto")
  const payload = {
    operator: input.operator,
    rows: input.table.rows,
    rowMeta: input.table.rowMeta,
    options: input.options,
  }
  const json = canonicalJson(payload)
  return createHash("sha256").update(json).digest("hex")
}

export function excludeContext<T extends Record<string, unknown>>(options: T): Record<string, unknown> {
  const { context: _ctx, ...rest } = options
  return rest
}
