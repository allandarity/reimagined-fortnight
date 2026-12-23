import { ChartLine, Table2 } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { Card } from '../ui/Card'
import { type Column, Table } from '../ui/Table'

interface Props<T> {
  title: string
  note?: ReactNode
  /** The same numbers as a table, for whoever wants to read them exactly or can't see the chart. */
  columns: Column<T>[]
  rows: T[]
  rowKey: (row: T, index: number) => string
  legend?: ReactNode
  children: ReactNode
}

export function ChartCard<T>({ title, note, columns, rows, rowKey, legend, children }: Props<T>) {
  const [asTable, setAsTable] = useState(false)
  const Icon = asTable ? ChartLine : Table2
  return (
    <Card
      title={title}
      note={note}
      actions={
        <button
          type="button"
          onClick={() => setAsTable(!asTable)}
          className="inline-flex items-center gap-1.5 rounded text-sm text-muted hover:text-ink"
        >
          <Icon aria-hidden className="size-4" />
          {asTable ? 'Chart' : 'Table'}
        </button>
      }
    >
      {asTable ? (
        <div className="max-h-96 overflow-y-auto">
          <Table caption={title} columns={columns} rows={rows} rowKey={rowKey} />
        </div>
      ) : (
        <>
          {legend}
          {children}
        </>
      )}
    </Card>
  )
}
