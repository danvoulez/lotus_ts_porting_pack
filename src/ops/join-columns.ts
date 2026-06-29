export function prefixedColumnNames(
  row: Record<string, unknown>,
  suffix: string,
  reserved: Set<string>
): Map<string, string> {
  const mapping = new Map<string, string>()
  for (const key of Object.keys(row)) {
    let candidate = `${key}${suffix}`
    let counter = 1
    while (reserved.has(candidate)) {
      candidate = `${key}${suffix}_${counter++}`
    }
    mapping.set(key, candidate)
    reserved.add(candidate)
  }
  return mapping
}

export function mergePrefixedRows(
  leftRow: Record<string, unknown>,
  leftSuffix: string,
  rightRow: Record<string, unknown>,
  rightSuffix: string
): Record<string, unknown> {
  const reserved = new Set<string>()
  const leftMapping = prefixedColumnNames(leftRow, leftSuffix, reserved)
  const rightMapping = prefixedColumnNames(rightRow, rightSuffix, reserved)

  const merged: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(leftRow)) {
    merged[leftMapping.get(key)!] = value
  }
  for (const [key, value] of Object.entries(rightRow)) {
    merged[rightMapping.get(key)!] = value
  }
  return merged
}
