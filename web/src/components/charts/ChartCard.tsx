import { ChartLine, Table2 } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { Card } from '../ui/Card'
import { type Column, Table } from '../ui/Table'

interface Props<T> {
  title: string
  note?: ReactNode
  /** How to read the chart. */
  help?: ReactNode
  /** The same numbers as a table, for whoever wants to read them exactly or can't see the chart. */
  columns: Column<T>[]
  rows: T[]
  rowKey: (row: T, index: number) => string
  legend?: ReactNode
  /** Next to the button for the table. */
  actions?: ReactNode
  children: ReactNode
}

export function ChartCard<T>({ title, note, help, columns, rows, rowKey, legend, actions, children }: Props<T>) {
  const [asTable, setAsTable] = useState(false)
  const Icon = asTable ? ChartLine : Table2
  return (
    <Card
      title={title}
      note={note}
      help={help}
      actions={
        <span className="flex items-center gap-2">
          {actions}
          <button
            type="button"
            aria-label={asTable ? 'Chart' : 'Table'}
            title={asTable ? 'Show the chart' : 'Show the numbers'}
            onClick={() => setAsTable(!asTable)}
            className="rounded p-1 text-muted hover:text-ink"
          >
            <Icon aria-hidden className="size-4" />
          </button>
        </span>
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
