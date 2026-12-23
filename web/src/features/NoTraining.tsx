import { Link } from '@tanstack/react-router'
import { buttonLook } from '../components/ui/Button'
import { EmptyState } from '../components/ui/Notice'

export function NoTraining() {
  return (
    <EmptyState
      title="Start with your Hevy export"
      action={
        <Link to="/upload" className={buttonLook('primary')}>
          Upload workouts
        </Link>
      }
    >
      Once your workouts are in, this shows how each week compares with the ones before and what to aim for next.
    </EmptyState>
  )
}
