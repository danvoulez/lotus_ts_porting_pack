const COLUMN_REF = /(?<!\{)\{(?!\{)(.*?)(?<!\})\}(?!\})/g

export function parseCols(langex: string): string[] {
  const out: string[] = []
  for (const match of langex.matchAll(COLUMN_REF)) {
    const col = match[1]?.trim()
    if (col && !out.includes(col)) out.push(col)
  }
  if (out.length === 0) {
    throw new Error(
      "Language expression contains no parameterized columns. Please specify the name of the relevant data column(s) in brackets {} within your language expression."
    )
  }
  return out
}

export function validateCols(langex: string, available: Iterable<string>): string[] {
  const cols = parseCols(langex)
  const set = new Set(available)
  const missing = cols.filter((c) => !set.has(c))
  if (missing.length) throw new Error(`Missing columns in langex: ${missing.join(", ")}`)
  return cols
}
