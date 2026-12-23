import { Link } from '@tanstack/react-router'
import type { ExerciseRef } from '../api/generated'

export function LiftLink({ exercise, className = '' }: { exercise: ExerciseRef; className?: string }) {
  return (
    <Link to="/exercises/$id" params={{ id: exercise.id }} className={`hover:underline ${className}`}>
      {exercise.name}
    </Link>
  )
}
