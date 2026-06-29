export type RowId = string

let nextRowId = 0
function makeRowId(): RowId {
  return `row-${nextRowId++}`
}

export interface LotusRowMeta {
  rowId: RowId
  sourceIndex: number
}

export interface LotusTable<Row extends Record<string, unknown> = Record<string, unknown>> {
  readonly rows: Row[]
  readonly rowMeta: LotusRowMeta[]
  readonly attrs: Record<string, unknown>
}

export function fromRows<Row extends Record<string, unknown>>(rows: Row[]): LotusTable<Row> {
  return {
    rows,
    rowMeta: rows.map((_, i) => ({ rowId: makeRowId(), sourceIndex: i })),
    attrs: {},
  }
}

export function appendColumn<Row extends Record<string, unknown>, K extends string>(
  table: LotusTable<Row>,
  column: K,
  values: unknown[],
): LotusTable<Row & Record<K, unknown>> {
  if (values.length !== table.rows.length) throw new Error(`Column length mismatch for ${column}`)
  return {
    rows: table.rows.map((row, i) => ({ ...row, [column]: values[i] }) as Row & Record<K, unknown>),
    rowMeta: table.rowMeta.slice(),
    attrs: { ...table.attrs },
  }
}
