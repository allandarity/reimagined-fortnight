import { Fragment, type ReactNode } from 'react'

/** "One, two and three", also when they are links. */
export const Listed = ({ items }: { items: ReactNode[] }) =>
  items.map((item, index) => (
    <Fragment key={index}>
      {index > 0 && (index === items.length - 1 ? ' and ' : ', ')}
      {item}
    </Fragment>
  ))
