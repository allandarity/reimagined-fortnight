import { type ReactNode, useState } from 'react'
import { Choice } from './Choice'

export interface Option {
  key: string
  label: string
  content: ReactNode
}

/** Charts that answer about the same question, one at a time. */
export function OneOf({ label, options }: { label: string; options: (Option | false | null | undefined)[] }) {
  const shown = options.filter((option) => !!option)
  const [picked, setPicked] = useState(shown[0]?.key)
  const current = shown.find((option) => option.key === picked) ?? shown[0]
  if (!current) return null
  return (
    <div className="flex min-w-0 flex-col gap-3">
      {shown.length > 1 && (
        <Choice
          label={label}
          options={shown.map(({ key, label: name }) => ({ value: key, label: name }))}
          value={current.key}
          onChange={setPicked}
        />
      )}
      {current.content}
    </div>
  )
}
