import { useQuery } from '@tanstack/react-query'
import { CalendarDays } from 'lucide-react'
import { listWorkoutsOptions } from '../api/generated/@tanstack/react-query.gen'
import { buttonLook } from '../components/ui/Button'
import { Popover } from '../components/ui/Popover'
import { usePerson } from '../lib/person'
import { WorkoutCalendar } from './WorkoutCalendar'

/** Jumps to any week or workout. */
export function WeekPicker({ day }: { day: string }) {
  const workouts = useQuery(listWorkoutsOptions({ query: { person: usePerson() } }))
  return (
    <Popover
      label="Pick a week or workout"
      triggerClass={buttonLook()}
      trigger={
        <>
          <CalendarDays aria-hidden className="size-4" />
          Pick a week
        </>
      }
    >
      {(close) =>
        workouts.data && <WorkoutCalendar key={day} workouts={workouts.data} day={day} onPick={close} />
      }
    </Popover>
  )
}
