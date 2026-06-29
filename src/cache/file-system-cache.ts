import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises"
import { join } from "node:path"
import type { Cache } from "./cache.js"

export interface FileSystemCacheOptions {
  directory: string
}

export class FileSystemCache<T = unknown> implements Cache<T> {
  private directory: string

  constructor(options: FileSystemCacheOptions) {
    this.directory = options.directory
  }

  private async ensureDirectory(): Promise<void> {
    await mkdir(this.directory, { recursive: true })
  }

  private pathFor(key: string): string {
    return join(this.directory, `${key}.json`)
  }

  async get(key: string): Promise<T | undefined> {
    try {
      const raw = await readFile(this.pathFor(key), "utf-8")
      return JSON.parse(raw) as T
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code
      if (code === "ENOENT") return undefined
      throw err
    }
  }

  async set(key: string, value: T): Promise<void> {
    await this.ensureDirectory()
    await writeFile(this.pathFor(key), JSON.stringify(value), "utf-8")
  }

  async reset(): Promise<void> {
    try {
      const entries = await readdir(this.directory)
      await Promise.all(entries.map((entry) => rm(join(this.directory, entry), { force: true })))
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code
      if (code === "ENOENT") return
      throw err
    }
  }
}
