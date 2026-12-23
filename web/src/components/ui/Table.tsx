import { type ReactNode, useState } from 'react'
import { Button } from './Button'

export interface Column<T> {
  header: string
  cell: (row: T) => ReactNode
  /** Numbers line up on the right. */
  numeric?: boolean
  /** Left out on a phone. */
  wide?: boolean
}

interface Props<T> {
  /** Said by screen readers, so it doesn't have to be on the page twice. */
  caption: string
  columns: Column<T>[]
  rows: T[]
  rowKey: (row: T, index: number) => string
  /** Long tables start with this many rows and a button for the rest. */
  shortened?: number
}

export function Table<T>({ caption, columns, rows, rowKey, shortened = Infinity }: Props<T>) {
  const [all, setAll] = useState(false)
  const shown = all ? rows : rows.slice(0, shortened)
  return (
    <div className="relative -mx-4 overflow-x-auto px-4 sm:-mx-5 sm:px-5">
      <table className="w-full text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-line text-left text-muted">
            {columns.map((column) => (
              <th key={column.header} scope="col" className={`py-2 pr-4 font-medium last:pr-0 ${align(column)}`}>
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {shown.map((row, index) => (
            <tr key={rowKey(row, index)} className="border-b border-line align-top last:border-0 hover:bg-well">
              {columns.map((column) => (
                <td key={column.header} className={`py-2 pr-4 last:pr-0 ${align(column)}`}>
                  {column.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {shown.length < rows.length && (
        <Button className="mt-3" onClick={() => setAll(true)}>
          Show all {rows.length}
        </Button>
      )}
    </div>
  )
}

const align = ({ numeric, wide }: { numeric?: boolean; wide?: boolean }) =>
  `${numeric ? 'text-right tabular-nums whitespace-nowrap' : ''} ${wide ? 'max-sm:hidden' : ''}`
